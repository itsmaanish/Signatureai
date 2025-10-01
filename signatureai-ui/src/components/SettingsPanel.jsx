import { Settings, Shield, Scale, Zap, HelpCircle } from "lucide-react";

const SettingsPanel = ({ threshold, onThresholdChange }) => {
  const presets = [
    {
      name: "High Security",
      value: 0.88,
      description: "Maximum security - catches most forgeries",
      icon: Shield,
      color: "text-red-600",
    },
    {
      name: "Balanced",
      value: 0.8,
      description: "Optimal balance - best overall accuracy",
      icon: Scale,
      color: "text-blue-600",
    },
    {
      name: "Permissive",
      value: 0.75,
      description: "More lenient - fewer false rejections",
      icon: Zap,
      color: "text-green-600",
    },
  ];

  const handlePresetClick = (value) => {
    onThresholdChange(value);
  };

  return (
    <div className="space-y-6">
      {/* Settings Header */}
      <div className="card p-6">
        <div className="flex items-center space-x-3 mb-6">
          <Settings className="h-6 w-6 text-blue-600" />
          <h2 className="text-xl font-semibold text-gray-900">
            Advanced Settings
          </h2>
        </div>

        {/* Threshold Slider */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">
              Base Similarity Threshold
            </label>
            <span className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
              {threshold.toFixed(2)}
            </span>
          </div>

          <div className="relative">
            <input
              type="range"
              min="0.65"
              max="0.95"
              step="0.01"
              value={threshold}
              onChange={(e) => onThresholdChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>0.65</span>
              <span>0.80</span>
              <span>0.95</span>
            </div>
          </div>

          <div className="flex items-center space-x-1 text-xs text-gray-500">
            <HelpCircle className="h-3 w-3" />
            <span>
              Recommended: 0.75-0.85. Values below 0.70 may cause false
              positives.
            </span>
          </div>
        </div>

        {/* Professional Presets */}
        <div className="mt-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            Professional Presets
          </h3>
          <div className="space-y-2">
            {presets.map((preset) => {
              const Icon = preset.icon;
              const isActive = Math.abs(threshold - preset.value) < 0.005;

              return (
                <button
                  key={preset.name}
                  onClick={() => handlePresetClick(preset.value)}
                  className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
                    isActive
                      ? "border-blue-500 bg-blue-50 shadow-sm"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <Icon className={`h-5 w-5 mt-0.5 ${preset.color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900">
                          {preset.name}
                        </p>
                        <span className="text-xs font-mono text-gray-500">
                          {preset.value}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {preset.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="card p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          📝 Professional Instructions
        </h3>
        <ol className="space-y-3 text-sm text-gray-600">
          <li className="flex items-start space-x-2">
            <span className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
              1
            </span>
            <span>
              Upload the <strong>reference signature</strong> (known genuine)
            </span>
          </li>
          <li className="flex items-start space-x-2">
            <span className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
              2
            </span>
            <span>
              Upload the <strong>test signature</strong> (to be verified)
            </span>
          </li>
          <li className="flex items-start space-x-2">
            <span className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
              3
            </span>
            <span>
              Click <strong>Analyze Signatures</strong> for professional
              analysis
            </span>
          </li>
          <li className="flex items-start space-x-2">
            <span className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium">
              4
            </span>
            <span>
              Follow the <strong>professional recommendation</strong>
            </span>
          </li>
        </ol>
      </div>
    </div>
  );
};

export default SettingsPanel;
