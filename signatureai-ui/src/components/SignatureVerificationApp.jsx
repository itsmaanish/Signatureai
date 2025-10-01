import { useState, useEffect } from "react";
import Header from "./Header";
import UploadSection from "./UploadSection";
import SettingsPanel from "./SettingsPanel";
import ResultsSection from "./ResultsSection";
import {
  verifySignatures,
  checkApiHealth,
  mockVerifySignatures,
} from "../services/api";

const SignatureVerificationApp = () => {
  const [referenceImage, setReferenceImage] = useState(null);
  const [testImage, setTestImage] = useState(null);
  const [threshold, setThreshold] = useState(0.7);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [apiAvailable, setApiAvailable] = useState(null);
  const [useMockApi, setUseMockApi] = useState(false);

  // Check API health on component mount
  useEffect(() => {
    const checkApi = async () => {
      const isAvailable = await checkApiHealth();
      setApiAvailable(isAvailable);
      if (!isAvailable) {
        setUseMockApi(true);
      }
    };
    checkApi();
  }, []);

  const handleAnalyze = async () => {
    if (!referenceImage || !testImage) {
      setError("Please upload both signature images");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setResults(null);

    try {
      const formData = new FormData();
      formData.append("reference_image", referenceImage.file);
      formData.append("test_image", testImage.file);
      formData.append("threshold", threshold);

      let response;
      if (useMockApi || !apiAvailable) {
        response = await mockVerifySignatures(formData);
      } else {
        response = await verifySignatures(formData);
      }

      setResults(response);
    } catch (err) {
      setError(err.message || "An error occurred during verification");
      // If API fails, try mock as fallback
      if (!useMockApi) {
        setUseMockApi(true);
        try {
          const formData = new FormData();
          formData.append("reference_image", referenceImage.file);
          formData.append("test_image", testImage.file);
          formData.append("threshold", threshold);
          const response = await mockVerifySignatures(formData);
          setResults(response);
          setError("Backend API unavailable. Using demo mode.");
        } catch (mockErr) {
          setError("Verification failed. Please try again.");
        }
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setReferenceImage(null);
    setTestImage(null);
    setResults(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header apiAvailable={apiAvailable} useMockApi={useMockApi} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Settings Panel */}
          <div className="lg:col-span-1">
            <SettingsPanel
              threshold={threshold}
              onThresholdChange={setThreshold}
            />
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Upload Section */}
            <UploadSection
              referenceImage={referenceImage}
              testImage={testImage}
              onReferenceImageChange={setReferenceImage}
              onTestImageChange={setTestImage}
              onAnalyze={handleAnalyze}
              onReset={handleReset}
              isAnalyzing={isAnalyzing}
              disabled={!referenceImage || !testImage}
            />

            {/* Error Display */}
            {error && (
              <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg
                      className="h-5 w-5 text-red-400"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-red-800">Error</h3>
                    <div className="mt-2 text-sm text-red-700">
                      <p>{error}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Results Section */}
            {results && (
              <ResultsSection results={results} threshold={threshold} />
            )}

            {/* Instructions */}
            {!results && !error && (
              <div className="mt-8 text-center text-gray-500">
                <p className="text-lg">
                  Upload both signature images to begin analysis
                </p>
                <p className="text-sm mt-2">
                  For best results, use clear, high-resolution signature images
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignatureVerificationApp;
