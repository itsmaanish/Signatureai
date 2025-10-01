#!/usr/bin/env python3
"""
Minimal Flask backend using the legacy `sign` module.
- Provides /verify and /verify-signatures endpoints compatible with the UI
- Uses sign/signature_matcher.py to compute distance and match
- Designed to run on port 8000 by default to match the frontend config
"""

import os
import tempfile
import time
from flask import Flask, request, jsonify, redirect, Response
from flask_cors import CORS
# Local imports from the legacy sign package (this file lives in sign/)
from signature_matcher import SignatureVerifier

import json
import urllib.request
import urllib.error
import urllib.parse


# --- Simple .env loader (no external dependency) ---
DEF_ENV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")

def load_env(path: str = DEF_ENV_PATH):
    try:
        if not os.path.exists(path):
            return
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip().strip('"').strip("'")
                os.environ.setdefault(k, v)
    except Exception:
        # Fail silently; env loading is best-effort
        pass

load_env()

app = Flask(__name__)

# Configure CORS from env. We need credentials for frontend dev server.
_allow_origins = os.environ.get("CORS_ALLOW_ORIGINS", "http://localhost:5174")
origins = [x.strip() for x in _allow_origins.split(",") if x.strip()]
CORS(
    app,
    resources={r"/*": {"origins": origins}},
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
)


# Public URLs used in backend-driven auth flow
BACKEND_BASE_URL = os.environ.get("BACKEND_BASE_URL", "http://localhost:8000")
FRONTEND_BASE_URL = os.environ.get("FRONTEND_BASE_URL", "http://localhost:5174")

# Configure model paths (relative to this file)
# --- Keycloak / OIDC config for token verification ---
KEYCLOAK_BASE_URL = os.environ.get("KEYCLOAK_BASE_URL", "https://momentum.accure.ai:9449")
KEYCLOAK_REALM = os.environ.get("KEYCLOAK_REALM", "MomentumRealm")

# --- MongoDB config ---
MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB_NAME = os.environ.get("MONGO_DB_NAME", "signatureai")
MONGO_USERS_COLLECTION = os.environ.get("MONGO_USERS_COLLECTION", "users")
MONGO_LOGINS_COLLECTION = os.environ.get("MONGO_LOGINS_COLLECTION", "user_logins")
MONGO_SUBMISSIONS_COLLECTION = os.environ.get("MONGO_SUBMISSIONS_COLLECTION", "submissions")
MONGO_GRIDFS_BUCKET = os.environ.get("MONGO_GRIDFS_BUCKET", "fs")


# Attempt to import pymongo and gridfs; keep app running if missing
mongo_client = None
mongo_db = None
mongo_fs = None
users_col = None
submissions_col = None

try:
    from pymongo import MongoClient
    import gridfs
    from bson import ObjectId

    def init_mongo():
        global mongo_client, mongo_db, mongo_fs, users_col, submissions_col
        try:
            mongo_client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
            mongo_db = mongo_client[MONGO_DB_NAME]
            # Touch server to validate connectivity (non-fatal on failure)
            try:
                _ = mongo_client.admin.command("ping")
            except Exception:
                pass
            mongo_fs = gridfs.GridFS(mongo_db, collection=MONGO_GRIDFS_BUCKET)
            users_col = mongo_db.get_collection(MONGO_USERS_COLLECTION)
            submissions_col = mongo_db.get_collection(MONGO_SUBMISSIONS_COLLECTION)
            # Create helpful indexes (best-effort)
            try:
                users_col.create_index("sub", unique=True)
            except Exception:
                pass
            try:
                submissions_col.create_index([("user_sub", 1), ("created_at", -1)])
            except Exception:
                pass
        except Exception:
            mongo_client = None
            mongo_db = None
            mongo_fs = None
            users_col = None
            submissions_col = None

    init_mongo()
except Exception:
    # pymongo not installed; app still works without persistence
    pass


def _record_login_event(access_token: str):
    """Fetch userinfo and upsert user + record a login event. Best-effort only."""
    try:
        if not access_token or users_col is None:
            return
        info = _fetch_keycloak_userinfo(access_token)
        if not info:
            return
        sub = info.get("sub") or info.get("id")
        username = info.get("preferred_username") or info.get("name")
        email = info.get("email")
        now = int(time.time())
        users_col.update_one(
            {"sub": sub},
            {"$set": {
                "sub": sub,
                "username": username,
                "email": email,
                "name": info.get("name"),
                "updated_at": now,
            }, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        # Optional: store login events in a separate collection
        try:
            mongo_db.get_collection(MONGO_LOGINS_COLLECTION).insert_one({
                "sub": sub,
                "username": username,
                "email": email,
                "login_at": now,
                "source": "auth_exchange",
            })
        except Exception:
            pass
    except Exception:
        pass


# --- Persistence helpers for submissions ---
def _extract_bearer_token() -> str:
    auth_header = request.headers.get("Authorization", "") or ""
    if isinstance(auth_header, str) and auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return ""


def _store_file_gridfs(path: str, filename: str, content_type: str, meta: dict | None = None):
    try:
        if mongo_fs is None or not os.path.exists(path):
            return None
        with open(path, "rb") as fh:
            file_id = mongo_fs.put(fh, filename=filename or os.path.basename(path), contentType=content_type or "application/octet-stream", metadata=meta or {})
            return file_id
    except Exception:
        return None


def _record_submission(userinfo: dict | None, ref_path: str, tst_path: str, ref_name: str, tst_name: str, ref_type: str, tst_type: str, result: dict):
    try:
        if submissions_col is None:
            return
        ref_file_id = _store_file_gridfs(ref_path, ref_name, ref_type, {"kind": "reference"})
        tst_file_id = _store_file_gridfs(tst_path, tst_name, tst_type, {"kind": "test"})
        ref_id_str = str(ref_file_id) if ref_file_id else None
        tst_id_str = str(tst_file_id) if tst_file_id else None
        ref_url = f"{BACKEND_BASE_URL}/files/{ref_id_str}" if ref_id_str else None
        tst_url = f"{BACKEND_BASE_URL}/files/{tst_id_str}" if tst_id_str else None
        sub_val = userinfo.get("sub") if userinfo else None
        doc = {
            "created_at": int(time.time()),
            "user": None,
            "user_sub": sub_val,
            "reference_file_id": ref_id_str,
            "reference_filename": ref_name,
            "reference_content_type": ref_type,
            "reference_url": ref_url,
            "test_file_id": tst_id_str,
            "test_filename": tst_name,
            "test_content_type": tst_type,
            "test_url": tst_url,
            # Optional: store the temp paths for debugging/traceability (may be ephemeral)
            "reference_path": ref_path,
            "test_path": tst_path,
            "result": result,
        }
        if userinfo:
            doc["user"] = {
                "sub": sub_val,
                "username": userinfo.get("preferred_username") or userinfo.get("name"),
                "email": userinfo.get("email"),
            }
        submissions_col.insert_one(doc)
    except Exception:
        pass

# --- File serving (GridFS) ---
@app.route("/files/<file_id>", methods=["GET"])
def get_file(file_id: str):
    """Stream a stored file by its GridFS ObjectId."""
    try:
        if mongo_fs is None:
            return jsonify({"status": "error", "error": "Storage not available"}), 503
        try:
            fid = ObjectId(file_id)
        except Exception:
            return jsonify({"status": "error", "error": "Invalid file id"}), 400
        try:
            fobj = mongo_fs.get(fid)
        except Exception:
            return jsonify({"status": "error", "error": "File not found"}), 404
        data = fobj.read()
        ctype = getattr(fobj, "contentType", None) or "application/octet-stream"
        fname = getattr(fobj, "filename", None) or file_id
        return Response(data, mimetype=ctype, headers={"Content-Disposition": f"inline; filename=\"{fname}\""})
    except Exception as e:
        return jsonify({"status": "error", "error": str(e)}), 500


# --- List submissions for a given user (by Keycloak sub/UID) ---
@app.route("/users/<sub>/submissions", methods=["GET"])
def list_user_submissions(sub: str):
    try:
        if submissions_col is None:
            return jsonify({"status": "error", "error": "Database not available"}), 503
        # Optional auth: if caller provides a token, enforce that it matches the requested sub
        token = _extract_bearer_token()
        info = _fetch_keycloak_userinfo(token) if token else None
        if info and info.get("sub") != sub:
            return jsonify({"status": "error", "error": "Forbidden: subject mismatch"}), 403
        items = []
        try:
            cursor = submissions_col.find({"user_sub": sub}).sort("created_at", -1)
            for d in cursor:
                items.append({
                    "_id": str(d.get("_id")),
                    "created_at": d.get("created_at"),
                    "reference_url": d.get("reference_url"),
                    "test_url": d.get("test_url"),
                    "reference_filename": d.get("reference_filename"),
                    "test_filename": d.get("test_filename"),
                    "result": d.get("result"),
                })
        except Exception:
            items = []
        return jsonify({"status": "success", "submissions": items})
    except Exception as e:
        return jsonify({"status": "error", "error": str(e)}), 500



def _fetch_keycloak_userinfo(token: str):
    """Validate the access token with Keycloak and return the userinfo dict or None."""
    if not token:
        return None
    url = f"{KEYCLOAK_BASE_URL}/realms/{KEYCLOAK_REALM}/protocol/openid-connect/userinfo"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status == 200:
                payload = resp.read().decode("utf-8", errors="ignore")
                try:
                    return json.loads(payload)
                except Exception:
                    return None
            return None
    except Exception:
        return None

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
EXTRACTOR_MODEL_PATH = os.path.join(BASE_DIR, os.environ.get("EXTRACTOR_MODEL_PATH", os.path.join("models", "extractor", "metric")))
CLEANER_MODEL_PATH = os.path.join(BASE_DIR, os.environ.get("CLEANER_MODEL_PATH", os.path.join("models", "cleaner", "small")))

# Decision strictness (default tuned to reduce false rejections)
STRICT_GENUINE_DISTANCE = float(os.environ.get("STRICT_GENUINE_DISTANCE", "0.18"))


# --- Client credentials for code exchange (server-side) ---
KEYCLOAK_CLIENT_ID = os.environ.get("KEYCLOAK_CLIENT_ID", "mvsign-client")
KEYCLOAK_CLIENT_SECRET = os.environ.get("KEYCLOAK_CLIENT_SECRET", "brUnYGC1q9sOG4NzaXucwYPSYUUict1s")

@app.route("/auth/exchange", methods=["POST"])
def auth_exchange():
    """Exchange an authorization code for tokens via Keycloak (server-side).

    Body can be JSON or form-encoded; expects { code, redirect_uri }.
    We forward the exact redirect_uri received from the frontend, because
    Keycloak requires an exact match with the code issuance.
    """
    payload = request.get_json(silent=True) or {}
    code = payload.get("code") or request.form.get("code")
    redirect_uri = payload.get("redirect_uri") or request.form.get("redirect_uri")
    if not code or not redirect_uri:
        return jsonify({
            "status": "error",
            "error": "Missing code or redirect_uri"
        }), 400

    token_url = f"{KEYCLOAK_BASE_URL}/realms/{KEYCLOAK_REALM}/protocol/openid-connect/token"
    body = (
        f"grant_type=authorization_code&client_id={urllib.parse.quote(KEYCLOAK_CLIENT_ID)}"
        f"&client_secret={urllib.parse.quote(KEYCLOAK_CLIENT_SECRET)}"
        f"&code={urllib.parse.quote(code)}&redirect_uri={urllib.parse.quote(redirect_uri)}"
    ).encode("utf-8")

    req = urllib.request.Request(
        token_url,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            text = resp.read().decode("utf-8", errors="ignore")
            data = json.loads(text)
            try:
                _record_login_event(data.get("access_token"))
            except Exception:
                pass
            return jsonify({
                "status": "success",
                "access_token": data.get("access_token"),
                "refresh_token": data.get("refresh_token"),
                "expires_in": data.get("expires_in"),
                "id_token": data.get("id_token"),
                "token_type": data.get("token_type"),
            })
    except urllib.error.HTTPError as e:
        try:
            err_text = e.read().decode("utf-8", errors="ignore")
            err_json = json.loads(err_text)
        except Exception:
            err_json = {"error": "Token exchange failed"}
        return jsonify({"status": "error", **err_json}), 400
    except Exception as e:
        return jsonify({"status": "error", "error": str(e)}), 500

# --- Backend-driven login and callback ---
@app.route("/auth/login", methods=["GET"])
def auth_login():
    """Redirect user to Keycloak for login using backend callback."""
    # Use backend callback to avoid frontend redirect_uri mismatches
    callback = f"{BACKEND_BASE_URL}/auth/callback"
    params = {
        "client_id": KEYCLOAK_CLIENT_ID,
        "redirect_uri": callback,
        "response_type": "code",
        "scope": "openid profile email",
    }
    q = urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
    auth_url = f"{KEYCLOAK_BASE_URL}/realms/{KEYCLOAK_REALM}/protocol/openid-connect/auth?{q}"
    return redirect(auth_url, code=302)


@app.route("/auth/callback", methods=["GET"])
def auth_callback():
    """Handle Keycloak redirect, exchange code, then forward token to the SPA."""
    code = request.args.get("code")
    if not code:
        # Fail closed: send error back to SPA
        return redirect(f"{FRONTEND_BASE_URL}?auth_error=missing_code", code=302)

    callback = f"{BACKEND_BASE_URL}/auth/callback"
    token_url = f"{KEYCLOAK_BASE_URL}/realms/{KEYCLOAK_REALM}/protocol/openid-connect/token"
    body = (
        f"grant_type=authorization_code&client_id={urllib.parse.quote(KEYCLOAK_CLIENT_ID)}"
        f"&client_secret={urllib.parse.quote(KEYCLOAK_CLIENT_SECRET)}"
        f"&code={urllib.parse.quote(code)}&redirect_uri={urllib.parse.quote(callback)}"
    ).encode("utf-8")

    req = urllib.request.Request(
        token_url,
        data=body,
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            text = resp.read().decode("utf-8", errors="ignore")
            data = json.loads(text)
            access_token = data.get("access_token")
            if not access_token:
                return redirect(f"{FRONTEND_BASE_URL}?auth_error=missing_token", code=302)
            # Redirect to SPA with token in query. SPA will store and clean the URL.
            return redirect(f"{FRONTEND_BASE_URL}?token={urllib.parse.quote(access_token)}", code=302)
    except urllib.error.HTTPError as e:
        try:
            err_text = e.read().decode("utf-8", errors="ignore")
            err_json = json.loads(err_text)
            error_slug = err_json.get("error") or "token_exchange_failed"
        except Exception:
            error_slug = "token_exchange_failed"
        return redirect(f"{FRONTEND_BASE_URL}?auth_error={urllib.parse.quote(error_slug)}", code=302)
    except Exception:
        return redirect(f"{FRONTEND_BASE_URL}?auth_error=token_exchange_exception", code=302)

    except Exception as e:
        return jsonify({"status": "error", "error": str(e)}), 500


# --- Simple auth status endpoint for the UI ---
@app.route("/auth/status", methods=["GET"])
def auth_status():
    """Validate Bearer token with Keycloak and return a compact user object.

    The UI calls this on startup with the access token it has. We avoid deep
    coupling by delegating validation to Keycloak's userinfo endpoint.
    """
    auth_header = request.headers.get("Authorization", "") or ""
    token = ""
    if isinstance(auth_header, str) and auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()

    if not token:
        return (
            jsonify({
                "status": "error",
                "authenticated": False,
                "error": "Missing bearer token",
            }),
            401,
        )

    info = _fetch_keycloak_userinfo(token)
    if info:
        user = {
            "id": info.get("sub"),
            "username": info.get("preferred_username") or info.get("name"),
            "name": info.get("name"),
            "email": info.get("email"),
        }
        return jsonify({"status": "success", "authenticated": True, "user": user})

    return (
        jsonify({
            "status": "error",
            "authenticated": False,
            "error": "Invalid or expired token",
        }),
        401,
    )

# Create a single verifier instance
verifier = None

def get_verifier():
    global verifier
    if verifier is None:
        use_gpu = os.environ.get("USE_GPU", "false").lower() in ("1", "true", "yes")
        verifier = SignatureVerifier(
            extractor_model_path=EXTRACTOR_MODEL_PATH,
            cleaner_model_path=CLEANER_MODEL_PATH,
            use_gpu=use_gpu,
        )
    return verifier


@app.route("/health", methods=["GET"])
def health():
    # Basic health info
    exists_extractor = os.path.exists(EXTRACTOR_MODEL_PATH)
    exists_cleaner = os.path.exists(CLEANER_MODEL_PATH)
    return jsonify({
        "status": "healthy",
        "models": {
            "extractor": exists_extractor,
            "cleaner": exists_cleaner,
        }
    })


# Accept both routes for compatibility with different UI variants
@app.route("/verify", methods=["POST"])
@app.route("/verify-signatures", methods=["POST"])
def verify_signatures():
    try:
        # Accept either field naming convention
        files = request.files
        ref_file = files.get("reference_image") or files.get("reference_signature")
        tst_file = files.get("test_image") or files.get("test_signature")

        if not ref_file or not tst_file:
            return jsonify({
                "status": "error",
                "error": "Both reference and test images are required (reference_image/test_image or reference_signature/test_signature)."
            }), 400

        # Optional threshold from UI:
        # UI sends similarity threshold in [0,1]; convert to distance for server-side decision.
        ui_thresh = None
        try:
            if "threshold" in request.form:
                ui_thresh = float(request.form.get("threshold"))
        except Exception:
            ui_thresh = None

        # Distance threshold used for decision (fallback to env if UI not provided)
        decision_distance_threshold = STRICT_GENUINE_DISTANCE
        # if ui_thresh is not None and 0.0 <= ui_thresh <= 1.0:
        #     decision_distance_threshold = max(0.0, min(1.0, 1.0 - ui_thresh))

        # Save to temp files
        tmp_dir = tempfile.mkdtemp(prefix="sign_legacy_")
        ref_path = os.path.join(tmp_dir, ref_file.filename or "reference.png")
        tst_path = os.path.join(tmp_dir, tst_file.filename or "test.png")
        ref_file.save(ref_path)
        tst_file.save(tst_path)

        start = time.time()
        v = get_verifier()
        feats, _ = v.run_inference([ref_path, tst_path], need_cleaning=True, cleaning_passes=1)
        # Use the computed decision_distance_threshold; the previous code referenced an undefined variable
        distance, raw_match = v.compare_signatures(feats, 0, 1, threshold=decision_distance_threshold)
        print("Distance, Raw Match: ", distance, raw_match)
        print("decision_distance_threshold", decision_distance_threshold)
        elapsed = time.time() - start

        # Map distance to a friendly confidence label
        if distance <= 0.05:
            confidence = "Very High"
        elif distance <= 0.10:
            confidence = "High"
        elif distance <= 0.15:
            confidence = "Medium"
        elif distance <= 0.20:
            confidence = "Low"
        elif distance <= 0.30:
            confidence = "Very Low"
        elif distance <= 0.50:
            confidence = "Low"
        elif distance <= 0.7:
            confidence = "Medium"
        else:
            confidence = "High"

        # Decision should match the threshold used above
        genuine = distance <= decision_distance_threshold
        status = "Genuine" if genuine else "Forged"

        # Respond with both legacy-style `results` and a flat structure for compatibility
        response = {
            "status": "success",
            "similarity_score": max(0.0, min(1.0, 1.0 - float(distance))),  # similarity from distance
            "is_genuine": bool(genuine),
            "prediction": status,
            "distance": float(distance),
            "confidence": confidence,
            "processing_time": elapsed,
            "results": {
                "status": status,
                "match": bool(genuine),
                "distance": float(distance),
                "confidence": confidence,
                "processing_time_ms": int(elapsed * 1000),
            },
        }

        # Best-effort: persist to MongoDB with images
        try:
            token = _extract_bearer_token()
            userinfo = _fetch_keycloak_userinfo(token) if token else None
            _record_submission(
                userinfo,
                ref_path,
                tst_path,
                ref_file.filename or "reference.png",
                tst_file.filename or "test.png",
                getattr(ref_file, "mimetype", "image/png"),
                getattr(tst_file, "mimetype", "image/png"),
                {
                    "similarity_score": response["similarity_score"],
                    "is_genuine": response["is_genuine"],
                    "prediction": response["prediction"],
                    "distance": response["distance"],
                    "confidence": response["confidence"],
                    "processing_time": response["processing_time"],
                },
            )
        except Exception:
            pass

        return jsonify(response)

    except Exception as e:
        return jsonify({
            "status": "error",
            "error": f"Verification failed: {e}"
        }), 500

if __name__ == "__main__":
    # Run on port 8000 to match the frontend default
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))

