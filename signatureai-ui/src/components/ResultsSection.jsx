import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  Cpu,
  Target,
} from "lucide-react";
import SimilarityGauge from "./SimilarityGauge";
import QualityAssessment from "./QualityAssessment";

const ResultsSection = ({ results, threshold }) => {
  const isGenuine = results.is_genuine;
  const score = results.similarity_score;

  const ResultHeader = () => (
    <div
      className={`p-6 rounded-lg text-center ${
        isGenuine ? "result-genuine" : "result-forged"
      }`}
    >
      <div className="flex items-center justify-center space-x-3">
        {isGenuine ? (
          <CheckCircle className="h-8 w-8 text-success-600" />
        ) : (
          <XCircle className="h-8 w-8 text-danger-600" />
        )}
        <h2 className="text-2xl font-bold">{results.prediction}</h2>
      </div>
    </div>
  );

  const ScoreMetric = () => (
    <div className="text-center">
      <div className="text-3xl font-bold text-gray-900">{score.toFixed(4)}</div>
      <div className="text-sm text-gray-500">Final Score</div>
      <div
        className={`text-sm font-medium ${
          score >= threshold ? "text-success-600" : "text-danger-600"
        }`}
      >
        {score >= threshold ? "+" : ""}
        {(score - threshold).toFixed(4)}
      </div>
    </div>
  );

  const ThresholdWarning = () => {
    if (threshold >= 0.75) return null;

    return (
      <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <div className="flex">
          <AlertTriangle className="h-5 w-5 text-yellow-400 mt-0.5" />
          <div className="ml-3">
            <h3 className="text-sm font-medium text-yellow-800">
              Low Threshold Warning
            </h3>
            <div className="mt-2 text-sm text-yellow-700">
              <p>
                Your threshold ({threshold.toFixed(2)}) is quite low. For
                signature verification, thresholds below 0.75 may result in
                false positives where different signatures are incorrectly
                marked as genuine. Consider using a threshold of 0.75 or higher
                for better accuracy.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const Recommendation = () => {
    const recommendation = results.recommendation;
    const isAccept = recommendation.includes("Accept");

    return (
      <div
        className={`p-4 rounded-lg border-l-4 ${
          isAccept
            ? "bg-success-50 border-success-500"
            : "bg-danger-50 border-danger-500"
        }`}
      >
        <div className="flex items-start space-x-3">
          {isAccept ? (
            <CheckCircle className="h-5 w-5 text-success-600 mt-0.5" />
          ) : (
            <XCircle className="h-5 w-5 text-danger-600 mt-0.5" />
          )}
          <div>
            <h3
              className={`font-medium ${
                isAccept ? "text-success-800" : "text-danger-800"
              }`}
            >
              Recommendation
            </h3>
            <p
              className={`text-sm mt-1 ${
                isAccept ? "text-success-700" : "text-danger-700"
              }`}
            >
              {recommendation}
            </p>
          </div>
        </div>
      </div>
    );
  };

  const ProcessingDetails = () => (
    <div className="grid grid-cols-2 gap-4">
      <div className="metric-card">
        <div className="flex items-center space-x-2">
          <Clock className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-medium text-gray-700">
            Processing Time
          </span>
        </div>
        <p className="text-lg font-semibold text-gray-900 mt-1">
          {(results.processing_time || 0).toFixed(3)}s
        </p>
      </div>

      <div className="metric-card">
        <div className="flex items-center space-x-2">
          <Target className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-medium text-gray-700">
            Threshold Used
          </span>
        </div>
        <p className="text-lg font-semibold text-gray-900 mt-1">
          {results.threshold_used.toFixed(4)}
        </p>
      </div>

      <div className="metric-card">
        <div className="flex items-center space-x-2">
          <Cpu className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-medium text-gray-700">Algorithm</span>
        </div>
        <p className="text-sm text-gray-900 mt-1">AccureIQ Model</p>
      </div>

      <div className="metric-card">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="h-4 w-4 text-blue-600" />
          <span className="text-sm font-medium text-gray-700">Confidence</span>
        </div>
        <p className="text-lg font-semibold text-gray-900 mt-1">
          {((results.accuracy || 0) * 100).toFixed(1)}%
        </p>
      </div>
    </div>
  );

  const AnalysisInterpretation = () => (
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-gray-900">
        Analysis Interpretation
      </h3>
      <div className="p-4 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-700">
          {isGenuine
            ? "The signatures appear to be from the same person. The similarity score exceeds the threshold, indicating a high likelihood of authenticity."
            : "The signatures appear to be from different people. The similarity score falls below the threshold, suggesting potential forgery or different authorship."}
        </p>

        {results.similarity_breakdown && (
          <div className="mt-3 pt-3 border-t border-gray-200">
            <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide">
              Similarity Breakdown
            </h4>
            <div className="mt-2 space-y-1">
              {Object.entries(results.similarity_breakdown).map(
                ([key, value]) => (
                  <div key={key} className="flex justify-between text-xs">
                    <span className="text-gray-600 capitalize">{key}:</span>
                    <span className="font-mono text-gray-900">
                      {typeof value === "number" ? value.toFixed(4) : value}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="mt-8 space-y-6 animate-fade-in">
      <div className="flex items-center space-x-2">
        <div className="h-6 w-6 bg-blue-600 rounded-full flex items-center justify-center">
          <span className="text-white text-sm font-bold">📊</span>
        </div>
        <h2 className="text-xl font-semibold text-gray-900">
          Verification Results
        </h2>
      </div>

      <ResultHeader />
      <ThresholdWarning />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <ScoreMetric />
        </div>

        <div className="lg:col-span-2">
          <SimilarityGauge score={score} threshold={threshold} />
        </div>
      </div>

      <Recommendation />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            📈 Detailed Analysis
          </h3>
          <ProcessingDetails />
        </div>

        <div>
          <AnalysisInterpretation />
        </div>
      </div>

      {results.validation_flags && (
        <QualityAssessment validationFlags={results.validation_flags} />
      )}
    </div>
  );
};

export default ResultsSection;
