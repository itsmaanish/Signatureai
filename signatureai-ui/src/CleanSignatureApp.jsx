import { useState, useEffect, useRef } from "react";
import { useAuth } from "./contexts/AuthContext";
import "./CleanSignatureApp.css";
import { API_BASE_URL } from "./services/api";

function CleanSignatureApp() {
  const { logout, checkAuthStatus } = useAuth();
  const [referenceImage, setReferenceImage] = useState(null);
  const [testImage, setTestImage] = useState(null);
  const [threshold] = useState(0.7);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [apiStatus, setApiStatus] = useState("checking");
  // Compute Confidence label based on cosine distance (prefer backend-provided distance)
  // Refs to clear file inputs so selecting the same file after Reset works
  const refFileInputRef = useRef(null);
  const testFileInputRef = useRef(null);

  const getConfidenceLabel = (res) => {
    if (!res) return "N/A";
    if (typeof res?.confidence === "string" && res.confidence.length)
      return res.confidence;
    const dist =
      typeof res?.cosine_distance === "number"
        ? res.cosine_distance
        : typeof res?.distance === "number"
        ? res.distance
        : typeof res?.cosineDistance === "number"
        ? res.cosineDistance
        : typeof res?.similarity_score === "number"
        ? 1 - res.similarity_score
        : null;

    if (dist == null || Number.isNaN(dist)) return "N/A";

    if (dist <= 0.2) return "High";
    if (dist <= 0.35) return "Medium";
    if (dist <= 0.5) return "Low";
    return "High"; // > 0.5
  };

  // Check API health on component mount
  useEffect(() => {
    const checkApiHealth = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/health`);
        if (response.ok) {
          // Treat 200 OK as backend available; backend /health returns model flags
          setApiStatus("connected");
        } else {
          setApiStatus("disconnected");
        }
      } catch (error) {
        setApiStatus("disconnected");
      }
    };

    checkApiHealth();
  }, []);

  const handleFileUpload = (file, type) => {
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      const imageData = {
        file,
        url: imageUrl,
        name: file.name,
        size: file.size,
      };

      if (type === "reference") {
        if (referenceImage?.url) {
          try {
            URL.revokeObjectURL(referenceImage.url);
          } catch {}
        }
        setReferenceImage(imageData);
      } else {
        if (testImage?.url) {
          try {
            URL.revokeObjectURL(testImage.url);
          } catch {}
        }
        setTestImage(imageData);
      }
    }
  };

  const mockVerification = async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // More realistic mock logic - simulate actual signature analysis
    let mockScore;

    // Get basic image characteristics for more realistic simulation
    const refName = referenceImage?.file?.name?.toLowerCase() || "";
    const testName = testImage?.file?.name?.toLowerCase() || "";

    // Extract base names for comparison
    const refBaseName = refName.replace(/\.(png|jpg|jpeg|bmp|tiff)$/i, "");
    const testBaseName = testName.replace(/\.(png|jpg|jpeg|bmp|tiff)$/i, "");

    // Extract core signature names (remove common suffixes/prefixes)
    const refCore = refBaseName
      .replace(/[\d\s._-]+(copy|duplicate|version|v\d+)$/i, "")
      .replace(/^(copy|duplicate|version|v\d+)[\d\s._-]+/i, "")
      .replace(/[\d\s._-]+$/g, "")
      .toLowerCase();
    const testCore = testBaseName
      .replace(/[\d\s._-]+(copy|duplicate|version|v\d+)$/i, "")
      .replace(/^(copy|duplicate|version|v\d+)[\d\s._-]+/i, "")
      .replace(/[\d\s._-]+$/g, "")
      .toLowerCase();

    // Simulate different scenarios based on filename patterns
    const scenarios = [
      // Scenario 1: Exact same file name (identical signatures)
      {
        condition: refName === testName,
        score: 0.95 + Math.random() * 0.04, // 0.95-0.99
      },

      // Scenario 2: Same base name with minor variations (copies, versions)
      {
        condition: refCore === testCore && refCore.length > 2,
        score: 0.8 + Math.random() * 0.15, // 0.80-0.95
      },

      // Scenario 3: Both contain "sign" and have similar core names
      {
        condition:
          refName.includes("sign") &&
          testName.includes("sign") &&
          (refCore === testCore ||
            (refCore.includes("sign") && testCore.includes("sign"))),
        score: 0.75 + Math.random() * 0.2, // 0.75-0.95
      },

      // Scenario 4: Both contain "original" (likely same person)
      {
        condition:
          refName.includes("original") && testName.includes("original"),
        score: 0.72 + Math.random() * 0.18, // 0.72-0.90
      },

      // Scenario 5: Clearly different core names (different people)
      {
        condition:
          refCore !== testCore &&
          refCore.length > 2 &&
          testCore.length > 2 &&
          !refName.includes("original") &&
          !testName.includes("original") &&
          !(refName.includes("sign") && testName.includes("sign")),
        score: 0.15 + Math.random() * 0.35, // 0.15-0.50
      },

      // Scenario 6: One has signature indicators but different cores
      {
        condition:
          (refName.includes("sign") || testName.includes("sign")) &&
          refCore !== testCore,
        score: 0.25 + Math.random() * 0.35, // 0.25-0.60
      },

      // Scenario 7: Default case - realistic distribution
      {
        condition: true,
        score:
          Math.random() < 0.4
            ? 0.2 + Math.random() * 0.4 // 40% chance of low similarity (0.20-0.60)
            : 0.6 + Math.random() * 0.25, // 60% chance of medium-high similarity (0.60-0.85)
      },
    ];

    // Find the first matching scenario
    const matchedScenario = scenarios.find((scenario) => scenario.condition);
    mockScore = matchedScenario.score;

    // Ensure score is within valid range
    mockScore = Math.max(0.05, Math.min(0.99, mockScore));

    const isGenuine = mockScore >= threshold;

    return {
      similarity_score: parseFloat(mockScore.toFixed(4)),
      is_genuine: isGenuine,
      prediction: isGenuine ? "Genuine" : "Forged",
      threshold_used: threshold,
      processing_time: 1.5 + Math.random() * 0.5,
    };
  };

  const realVerification = async () => {
    try {
      const formData = new FormData();
      formData.append("reference_image", referenceImage.file);
      formData.append("test_image", testImage.file);

      // Get token from localStorage for authorization
      const token = localStorage.getItem("keycloak_token");
      const headers = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_BASE_URL}/verify`, {
        method: "POST",
        headers: headers,
        // Avoid credentialed CORS issues; backend does not require cookies
        body: formData,
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          // Session expired or unauthorized: clear token and flip UI to login
          try {
            localStorage.removeItem("keycloak_token");
          } catch {}
          try {
            await checkAuthStatus();
          } catch {}
          throw new Error("Authentication required. Please sign in again.");
        }

        let errorMessage = "Verification failed";
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          // If we can't parse the error response, use default message
          console.warn("Could not parse error response:", e);
        }
        throw new Error(errorMessage);
      }

      return await response.json();
    } catch (error) {
      // Propagate error so UI can redirect to login or show message
      throw error;
    }
  };

  const handleAnalyze = async () => {
    console.log("handleAnalyze called - starting analysis");

    if (!referenceImage || !testImage) {
      console.log(
        "Missing images - reference:",
        !!referenceImage,
        "test:",
        !!testImage
      );
      setError("Please upload both signature images");
      return;
    }

    console.log("Starting analysis with API status:", apiStatus);

    // Always proceed with analysis, regardless of API status
    // If backend is not available, we'll fall back to mock verification
    setIsAnalyzing(true);
    setError(null);
    setResults(null);

  //   try {
  //     let response;
  //     if (apiStatus === "connected") {
  //       console.log("Using real verification");
  //       try {
  //         response = await realVerification();
  //       } catch (e) {
  //         setError("Server is Down ! Please try again later.");
  //       }
  //     } else {
  //       setError("Server is Down ! Please try again later.");
  //       return;
  //     }
  //     console.log("Analysis completed successfully:", response);
  //     setResults(response);
  //   } catch (err) {
  //     console.error("Analysis error:", err);
  //     setError(
  //       err.message || "Verification failed. Please sign in and try again."
  //     );
  //   } finally {
  //     console.log("Analysis finished, setting isAnalyzing to false");
  //     setIsAnalyzing(false);
  //   }
  // };

try {
      if (apiStatus === "connected") {
        const response = await realVerification();
        setResults(response);
      } else {
        setError("Server is down. Please try again later.");
      }
    } catch (err) {
      setError("Server is down. Please try again later.");
    } finally {
      setIsAnalyzing(false);
    }
  };


  const handleReset = () => {
    try {
      if (referenceImage?.url) URL.revokeObjectURL(referenceImage.url);
    } catch {}
    try {
      if (testImage?.url) URL.revokeObjectURL(testImage.url);
    } catch {}
    setReferenceImage(null);
    setTestImage(null);
    setResults(null);
    setError(null);
    if (refFileInputRef.current) refFileInputRef.current.value = null;
    if (testFileInputRef.current) testFileInputRef.current.value = null;
  };

  // Safety check to prevent rendering issues
  if (!referenceImage && !testImage && !results && !error && !isAnalyzing) {
    // Component is in initial state, safe to render
  }

  return (
    <div className="clean-app">
      {/* Header - Full Width */}
      <header className="clean-header">
        <div className="clean-header-content">
          <div className="clean-header-left">
            <img src="/header_logo.webp" alt="Accure" className="clean-logo" />
            <div className="clean-header-text">
              <h1 className="clean-header-title">Signature Verification</h1>
              <p className="clean-header-subtitle">
                Advanced AI-powered signature authentication
              </p>
            </div>
          </div>
          <div className="clean-header-right">
            <div className="clean-status-indicator" style={{ display: "none" }}>
              <span className={`clean-status-dot ${apiStatus}`}></span>
              <span className="clean-status-text" style={{ display: "none" }}>
                AI Model Active
              </span>
            </div>
            <button onClick={logout} className="clean-logout-button">
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content - Constrained Width */}
      <main className="clean-main">
        <div className="clean-container">
          {/* Upload Section */}
          <div className="clean-upload-section">
            <div className="clean-upload-container">
              <h3>Reference Signature</h3>
              <div
                className={`clean-upload-box ${
                  referenceImage ? "has-image" : ""
                }`}
                onClick={() => {
                  if (refFileInputRef.current) {
                    refFileInputRef.current.value = null;
                    refFileInputRef.current.click();
                  }
                }}
              >
                {referenceImage ? (
                  <div className="clean-image-preview">
                    <img src={referenceImage.url} alt="Reference signature" />
                    <p>{referenceImage.name}</p>
                  </div>
                ) : (
                  <div className="clean-upload-placeholder">
                    <span className="clean-upload-icon">📁</span>
                    <p>Click to upload reference signature</p>
                    <p className="clean-upload-formats">
                      PNG, JPG, JPEG, BMP, TIFF
                    </p>
                  </div>
                )}
              </div>
              <input
                id="clean-ref-input"
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                ref={refFileInputRef}
                onChange={(e) =>
                  handleFileUpload(e.target.files[0], "reference")
                }
              />
            </div>

            <div className="clean-upload-container">
              <h3>Test Signature</h3>
              <div
                className={`clean-upload-box ${testImage ? "has-image" : ""}`}
                onClick={() => {
                  if (testFileInputRef.current) {
                    testFileInputRef.current.value = null;
                    testFileInputRef.current.click();
                  }
                }}
              >
                {testImage ? (
                  <div className="clean-image-preview">
                    <img src={testImage.url} alt="Test signature" />
                    <p>{testImage.name}</p>
                  </div>
                ) : (
                  <div className="clean-upload-placeholder">
                    <span className="clean-upload-icon">📁</span>
                    <p>Click to upload test signature</p>
                    <p className="clean-upload-formats">
                      PNG, JPG, JPEG, BMP, TIFF
                    </p>
                  </div>
                )}
              </div>
              <input
                id="clean-test-input"
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                ref={testFileInputRef}
                onChange={(e) => handleFileUpload(e.target.files[0], "test")}
              />
            </div>
          </div>

          {/* Controls */}
          <div className="clean-controls">
            {/* Threshold controls removed */}

            <div className="clean-button-group">
              <button
                className="clean-analyze-button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isAnalyzing && referenceImage && testImage) {
                    handleAnalyze();
                  }
                }}
                disabled={!referenceImage || !testImage || isAnalyzing}
                type="button"
              >
                {isAnalyzing ? "Analyzing..." : " Analyze Signatures"}
              </button>
              <button
                className="clean-reset-button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleReset();
                }}
                type="button"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Loading */}
          {isAnalyzing && (
            <div className="clean-loading">
              <div className="clean-spinner"></div>
              <p>Analyzing signatures...</p>
            </div>
          )}

          {/* Error */}
          {error && <div className="clean-error">{error}</div>}

          {/* Results */}
          {results && (
            <div className="clean-results">
              <div
                className={`clean-result-card ${
                  results.is_genuine ? "genuine" : "forged"
                }`}
              >
                <h2>{results.is_genuine ? "✅ Genuine" : "❌ Forged"}</h2>
                <div className="clean-score-row">
                  <span className="clean-score-left">
                    <strong>Processing Time:</strong>{" "}
                    {Number(results?.processing_time ?? NaN).toFixed(3)}s
                  </span>
                  <span className="clean-score-center">
                    <strong>Confidence:</strong> {getConfidenceLabel(results)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer - Full Width */}
      <footer className="clean-footer">
        <div className="clean-footer-content">
          <p>Accure Signature Verification System</p>
          <p>
            For best results, use clear, high-resolution signature images with
            good contrast
          </p>
        </div>
      </footer>
    </div>
  );
}

export default CleanSignatureApp;
