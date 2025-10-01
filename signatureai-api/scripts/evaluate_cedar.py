#!/usr/bin/env python3
"""
Evaluate the Signature Matching model on the CEDAR dataset with balanced pairs.

- Uses the same model pipeline as the UI (signatureai-api/signature_matcher.py)
- Supports balanced sampling of genuine-vs-genuine and genuine-vs-forged pairs
- Lets you choose total pair count: 10, 3000, 20000, or custom
- Saves results to CSV and (if openpyxl is available) to Excel with a confusion matrix sheet

Example:
  python signatureai-api/scripts/evaluate_cedar.py \
      --dataset-root dataset/CEDAR/CEDAR \
      --preset 10 \
      --output-dir output \
      --threshold 0.50 \
      --use-cleaner

GPU usage:
  - CPU (default): --use-gpu false (or omit)
  - GPU:           --use-gpu true (and ensure proper TF GPU setup)
"""

import argparse
import csv
import json
import os
import random
import sys
import time
from collections import defaultdict
from datetime import datetime
from itertools import combinations

# Import the same verifier used by the API/UI
THIS_DIR = os.path.dirname(os.path.abspath(__file__))
API_DIR = os.path.abspath(os.path.join(THIS_DIR, ".."))
if API_DIR not in sys.path:
    sys.path.insert(0, API_DIR)
# Stabilize TF CPU kernels (disable oneDNN to avoid MKL conv2d_transpose issues on some CPUs)
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")


from signature_matcher import SignatureVerifier  # noqa: E402

try:
    import openpyxl  # noqa: F401
    from openpyxl import Workbook  # Optional; used for Excel output
except Exception as e:
    print(f"[WARN] openpyxl import failed: {e}")
    Workbook = None


# Project root (repo root)
ROOT_DIR = os.path.abspath(os.path.join(API_DIR, ".."))


def resolve_dataset_root(dataset_root: str) -> str:
    """Resolve dataset root robustly so the script works from any CWD.
    Tries as-given, then relative to repo root.
    """
    # As provided
    if os.path.isdir(dataset_root):
        return dataset_root
    # Relative to repo root
    candidate = os.path.join(ROOT_DIR, dataset_root)
    if os.path.isdir(candidate):
        return candidate
    raise FileNotFoundError(
        f"Dataset root not found: {dataset_root} (also tried: {candidate})"
    )


def compute_distances(verifier: SignatureVerifier, pairs, need_cleaning=True, cleaning_passes=1):
    """Return list of (distance, true_match) for given pairs, with cached embeddings."""
    all_imgs = []
    for rec in pairs:
        all_imgs.append(rec['sign1'])
        all_imgs.append(rec['sign2'])
    emb = batch_embeddings(verifier, all_imgs, need_cleaning=need_cleaning, cleaning_passes=cleaning_passes)
    dist_labels = []
    for rec in pairs:
        v1, v2 = emb[rec['sign1']], emb[rec['sign2']]
        distance = float(verifier.matcher.cosine_distance(v1, v2))
        dist_labels.append((distance, 1 if rec['match'] else 0))
    return dist_labels


def _metrics_from_threshold(dist_labels, thr):
    tp = tn = fp = fn = 0
    for d, y in dist_labels:
        pred = 1 if d <= thr else 0
        if y == 1 and pred == 1:
            tp += 1
        elif y == 0 and pred == 0:
            tn += 1
        elif y == 1 and pred == 0:
            fn += 1
        else:
            fp += 1
    total = max(1, len(dist_labels))
    acc = (tp + tn) / total
    tpr = tp / max(1, tp + fn)
    tnr = tn / max(1, tn + fp)
    bal_acc = 0.5 * (tpr + tnr)
    return {
        'threshold': thr,
        'tp': tp, 'tn': tn, 'fp': fp, 'fn': fn,
        'accuracy': acc,
        'tpr': tpr, 'tnr': tnr, 'balanced_accuracy': bal_acc,
    }


def calibrate_threshold(verifier: SignatureVerifier, dataset_root: str, num_pairs: int,
                        need_cleaning=True, cleaning_passes=1, seed: int = 42,
                        metric: str = 'balanced_accuracy'):
    """Find threshold that maximizes chosen metric using a balanced calibration set."""
    calib_pairs = build_balanced_pairs(dataset_root, num_pairs, seed=seed)
    dist_labels = compute_distances(verifier, calib_pairs, need_cleaning=need_cleaning,
                                    cleaning_passes=cleaning_passes)
    # Candidate thresholds from unique distances
    uniq_ds = sorted({d for d, _ in dist_labels})
    if not uniq_ds:
        return 0.18, {'note': 'no distances'}
    best = None
    for thr in uniq_ds:
        m = _metrics_from_threshold(dist_labels, thr)
        score = m['balanced_accuracy'] if metric == 'balanced_accuracy' else m['accuracy']
        if best is None or score > best['score'] or (abs(score - best['score']) < 1e-9 and m['fp'] < best['metrics']['fp']):
            best = {'threshold': thr, 'score': score, 'metrics': m}
    return best['threshold'], best['metrics']


def find_writers(dataset_root: str):
    """Return sorted list of writer directories under the dataset root."""
    if not os.path.isdir(dataset_root):
        raise FileNotFoundError(f"Dataset root not found: {dataset_root}")
    dirs = [
        os.path.join(dataset_root, d)
        for d in os.listdir(dataset_root)
        if os.path.isdir(os.path.join(dataset_root, d))
    ]
    # Keep numeric ordering if folder names are numbers
    try:
        dirs = sorted(dirs, key=lambda p: int(os.path.basename(p)))
    except Exception:
        dirs.sort()
    return dirs


def list_signatures(writer_dir: str):
    """List genuine and forged signature image paths for a writer folder.

    CEDAR folder naming:
      - genuine:   original_<writerId>_<n>.png
      - forgeries: forgeries_<writerId>_<n>.png
    """
    genuines, forgeries = [], []
    for fname in os.listdir(writer_dir):
        if not fname.lower().endswith((".png", ".jpg", ".jpeg")):
            continue
        if fname.lower().startswith("original_"):
            genuines.append(os.path.join(writer_dir, fname))
        elif fname.lower().startswith("forgeries_"):
            forgeries.append(os.path.join(writer_dir, fname))
    genuines.sort()
    forgeries.sort()
    return genuines, forgeries


def build_balanced_pairs(dataset_root: str, total_pairs: int, seed: int = 42):
    """Build a balanced set of pairs across writers: half genuine-genuine, half genuine-forged.

    Returns list of dicts: {
      'sign1': path1, 'sign2': path2,
      'match': 1 or 0,
      'classification': 'genuine vs genuine' or 'genuine vs forged'
    }
    """
    random.seed(seed)
    writers = find_writers(dataset_root)

    # Collect candidate pairs per type
    genuine_pairs = []  # (p1, p2)
    forged_pairs = []   # (p1_genuine, p2_forged)

    for wdir in writers:
        genuines, forgeries = list_signatures(wdir)
        # Genuine-vs-Genuine: all 2-combinations without self
        for (a, b) in combinations(genuines, 2):
            genuine_pairs.append((a, b))
        # Genuine-vs-Forged: cross product
        for g in genuines:
            for f in forgeries:
                forged_pairs.append((g, f))

    if not genuine_pairs or not forged_pairs:
        raise RuntimeError("Insufficient pairs in dataset. Check dataset structure.")

    random.shuffle(genuine_pairs)
    random.shuffle(forged_pairs)

    half = total_pairs // 2
    num_genuine = half
    num_forged = total_pairs - half

    selected = []
    for a, b in genuine_pairs[:num_genuine]:
        selected.append({
            'sign1': a,
            'sign2': b,
            'match': 1,
            'classification': 'genuine vs genuine'
        })
    for a, b in forged_pairs[:num_forged]:
        selected.append({
            'sign1': a,
            'sign2': b,
            'match': 0,
            'classification': 'genuine vs forged'
        })

    random.shuffle(selected)
    return selected


def batch_embeddings(verifier: SignatureVerifier, image_paths, need_cleaning=True, cleaning_passes=1):
    """Compute embeddings for unique image paths in one batch and return path->vector map."""
    uniq = list(dict.fromkeys(image_paths))  # preserve order, dedupe
    feats, _ = verifier.run_inference(uniq, need_cleaning=need_cleaning, cleaning_passes=cleaning_passes)
    cache = {p: feats[i] for i, p in enumerate(uniq)}
    return cache


def evaluate_pairs(verifier: SignatureVerifier, pairs, threshold: float, need_cleaning=True, cleaning_passes=1):
    """Evaluate all pairs, returning records including distance and generated_score."""
    # Pre-compute embeddings
    all_imgs = []
    for rec in pairs:
        all_imgs.append(rec['sign1'])
        all_imgs.append(rec['sign2'])
    emb = batch_embeddings(verifier, all_imgs, need_cleaning=need_cleaning, cleaning_passes=cleaning_passes)

    results = []
    tp = tn = fp = fn = 0
    for rec in pairs:
        v1, v2 = emb[rec['sign1']], emb[rec['sign2']]
        distance = float(verifier.matcher.cosine_distance(v1, v2))
        pred_match = bool(distance <= threshold)
        true_match = bool(rec['match'])

        if true_match and pred_match:
            tp += 1
        elif (not true_match) and (not pred_match):
            tn += 1
        elif true_match and (not pred_match):
            fn += 1
        else:
            fp += 1

        results.append({
            'sign1_name': os.path.basename(rec['sign1']),
            'sign2_name': os.path.basename(rec['sign2']),
            'sign1_path': rec['sign1'],
            'sign2_path': rec['sign2'],
            'match': 1 if true_match else 0,
            'generated_score': max(0.0, min(1.0, 1.0 - distance)),
            'distance': distance,
            'predicted_match': 1 if pred_match else 0,
            'predicted_label': 'Genuine' if pred_match else 'Forged',
            'classification': rec['classification'],
        })

    cm = {
        'TP': tp,
        'TN': tn,
        'FP': fp,
        'FN': fn,
    }
    return results, cm


def save_csv(path: str, rows):
    fieldnames = [
        'sign1_name', 'sign2_name', 'match', 'generated_score',
        'distance', 'predicted_match', 'predicted_label', 'classification',
        'sign1_path', 'sign2_path'
    ]
    with open(path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            writer.writerow({k: r.get(k) for k in fieldnames})


def save_confusion_csv(path: str, cm):
    with open(path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(["", "pred_0", "pred_1"])  # header
        writer.writerow(["true_0", cm['TN'], cm['FP']])
        writer.writerow(["true_1", cm['FN'], cm['TP']])


def save_excel(path: str, rows, cm):
    if Workbook is None:
        print("[WARN] openpyxl not available; skipping Excel output. To enable, install openpyxl.")
        return False
    wb = Workbook()
    ws = wb.active
    ws.title = 'results'
    headers = ['sign1_name', 'sign2_name', 'match', 'generated_score', 'distance', 'predicted_match', 'predicted_label', 'classification']
    ws.append(headers)
    for r in rows:
        ws.append([r.get(h) for h in headers])

    # Confusion matrix sheet with 0/1 form
    cm_ws = wb.create_sheet('confusion_matrix')
    cm_ws.append(["", "pred_0", "pred_1"])  # header
    cm_ws.append(["true_0", cm['TN'], cm['FP']])
    cm_ws.append(["true_1", cm['FN'], cm['TP']])

    wb.save(path)
    return True


def parse_args():
    p = argparse.ArgumentParser(description="Balanced evaluation on CEDAR with the UI model.")
    p.add_argument('--dataset-root', type=str, default=os.path.join('dataset', 'CEDAR', 'CEDAR'),
                   help='Path to CEDAR writer folders (default: dataset/CEDAR/CEDAR)')
    p.add_argument('--output-dir', type=str, default='output', help='Where to save results')
    p.add_argument('--preset', type=str, default='10', choices=['10', '3000', '20000', 'custom'],
                   help='How many total pairs to evaluate')
    p.add_argument('--custom-count', type=int, default=None, help='Total pairs when --preset custom')
    p.add_argument('--threshold', type=float, default=0.18, help='Distance threshold for match (default: 0.18; matches Matcher default)')
    p.add_argument('--auto-calibrate', type=int, default=0,
                   help='If > 0, calibrate threshold on this many balanced pairs before evaluation')
    p.add_argument('--calib-metric', type=str, default='balanced_accuracy', choices=['balanced_accuracy','accuracy'],
                   help='Metric to optimize during auto-calibration (default: balanced_accuracy)')
    p.add_argument('--use-cleaner', action='store_true', help='Run cleaner before embedding extraction')
    p.add_argument('--cleaning-passes', type=int, default=1, help='Number of cleaner passes when --use-cleaner is set (default: 1)')
    p.add_argument('--batch-size-extractor', type=int, default=8, help='Batch size for extractor model.predict (default: 8)')
    p.add_argument('--batch-size-cleaner', type=int, default=8, help='Batch size for cleaner model.predict (default: 8)')
    p.add_argument('--use-gpu', action='store_true', help='Use GPU if available')
    p.add_argument('--seed', type=int, default=42, help='Random seed for sampling')
    return p.parse_args()


def main():
    args = parse_args()

    # Determine total pairs
    if args.preset == 'custom':
        if not args.custom_count or args.custom_count <= 0:
            raise SystemExit("--custom-count must be provided and > 0 when --preset custom")
        total_pairs = args.custom_count
    else:
        total_pairs = int(args.preset)

    # Resolve dataset path robustly regardless of CWD
    dataset_root = resolve_dataset_root(args.dataset_root)

    # Model paths (match API defaults)
    extractor_model_path = os.path.join(API_DIR, 'models', 'extractor', 'metric')
    cleaner_model_path = os.path.join(API_DIR, 'models', 'cleaner', 'small') if args.use_cleaner else None

    # Init verifier
    verifier = SignatureVerifier(
        extractor_model_path=extractor_model_path,
        cleaner_model_path=cleaner_model_path,
        use_gpu=args.use_gpu,
    )
    # Reduce batch sizes for CPU stability (configurable)
    try:
        if hasattr(verifier.extractor, 'batch_size') and args.batch_size_extractor:
            verifier.extractor.batch_size = int(args.batch_size_extractor)
        if verifier.cleaner is not None and hasattr(verifier.cleaner, 'batch_size') and args.batch_size_cleaner:
            verifier.cleaner.batch_size = int(args.batch_size_cleaner)
    except Exception:
        pass

    # Optional: auto-calibrate threshold
    if args.auto_calibrate and args.auto_calibrate > 0:
        calib_thr, calib_metrics = calibrate_threshold(
            verifier,
            dataset_root,
            num_pairs=args.auto_calibrate,
            need_cleaning=bool(args.use_cleaner and cleaner_model_path),
            cleaning_passes=args.cleaning_passes,
            seed=args.seed,
            metric=args.calib_metric,
        )
        print(f"[CALIBRATION] Selected threshold: {calib_thr:.5f} using {args.calib_metric}")
        print(f"[CALIBRATION] Metrics: {json.dumps(calib_metrics, indent=2)}")
        args.threshold = float(calib_thr)

    # Build balanced pairs for evaluation
    pairs = build_balanced_pairs(dataset_root, total_pairs, seed=args.seed)

    # Evaluate
    t0 = time.time()
    results, cm = evaluate_pairs(
        verifier,
        pairs,
        threshold=args.threshold,
        need_cleaning=bool(args.use_cleaner and cleaner_model_path),
        cleaning_passes=args.cleaning_passes,
    )
    elapsed = time.time() - t0

    # Make output dir
    os.makedirs(args.output_dir, exist_ok=True)
    stamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    base = f"eval_cedar_pairs{total_pairs}_{stamp}"
    csv_path = os.path.join(args.output_dir, base + '.csv')
    xlsx_path = os.path.join(args.output_dir, base + '.xlsx')
    cm_csv_path = os.path.join(args.output_dir, base + '_cm.csv')

    save_csv(csv_path, results)
    excel_ok = save_excel(xlsx_path, results, cm)
    save_confusion_csv(cm_csv_path, cm)

    # Summary
    summary = {
        'total_pairs': len(results),
        'threshold': args.threshold,
        'tp': cm['TP'], 'tn': cm['TN'], 'fp': cm['FP'], 'fn': cm['FN'],
        'accuracy': (cm['TP'] + cm['TN']) / max(1, len(results)),
        'csv': os.path.abspath(csv_path),
        'excel': os.path.abspath(xlsx_path) if excel_ok else None,
        'cm_csv': os.path.abspath(cm_csv_path),
        'elapsed_sec': elapsed,
    }

    # Print summary in requested style
    print("SIGNATURE MATCHING:")
    print("\nTASK:")
    print("1. Create a pair of forged signatures: input_1: one sign from genuine, input_2: one sign from forged, match: 0, Classification: genuine vs forged")
    print("2. Create a pair of genuine signatures: input_1: one sign from genuine, input_2: one sign from genuine, match: 1, Classification: genuine vs genuine")
    print("NOTE: if input1=input2 then do not take it.")
    print("\nSUMMARY:")
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()

