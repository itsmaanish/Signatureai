import { CheckCircle, XCircle, Search } from "lucide-react";

const QualityAssessment = ({ validationFlags }) => {
  const QualityIndicator = ({ label, isGood }) => (
    <div className="flex items-center space-x-2">
      {isGood ? (
        <CheckCircle className="h-4 w-4 text-success-500" />
      ) : (
        <XCircle className="h-4 w-4 text-danger-500" />
      )}
      <span
        className={`text-sm ${isGood ? "text-success-700" : "text-danger-700"}`}
      >
        {label}: {isGood ? "Good" : "Poor"}
      </span>
    </div>
  );

  const ImageQuality = ({ title, quality }) => (
    <div className="space-y-3">
      <h4 className="font-medium text-gray-900">{title}</h4>
      <div className="space-y-2">
        <QualityIndicator
          label="Size"
          isGood={quality?.min_size_ok !== false}
        />
        <QualityIndicator
          label="Contrast"
          isGood={quality?.good_contrast !== false}
        />
        <QualityIndicator
          label="Content"
          isGood={quality?.has_content !== false}
        />
      </div>
    </div>
  );

  if (!validationFlags || Object.keys(validationFlags).length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-2">
        <Search className="h-5 w-5 text-blue-600" />
        <h3 className="text-lg font-medium text-gray-900">
          🔍 Image Quality Assessment
        </h3>
      </div>

      <div className="card p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {validationFlags.image1_quality && (
            <ImageQuality
              title="Reference Image Quality"
              quality={validationFlags.image1_quality}
            />
          )}

          {validationFlags.image2_quality && (
            <ImageQuality
              title="Test Image Quality"
              quality={validationFlags.image2_quality}
            />
          )}
        </div>

        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>Tip:</strong> For best results, ensure both images are
            clear, well-contrasted, and contain sufficient signature content.
            Poor image quality may affect verification accuracy.
          </p>
        </div>
      </div>
    </div>
  );
};

export default QualityAssessment;
