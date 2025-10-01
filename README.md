# SignatureAI - Advanced Signature Verification System

A professional-grade signature verification system powered by deep learning, featuring a modern React frontend and robust Python Flask backend with PyTorch neural networks.

##  Project Architecture

```
signatureai/
├── signature-ui/           # React frontend application
│   ├── src/               # React source code & components
│   ├── public/            # Static assets
│   ├── package.json       # Frontend dependencies
│   └── README.md          # Frontend documentation
├── signature-api/         # Python Flask backend
│   ├── app.py            # Main Flask application
│   ├── model.py          # Neural network architecture
│   ├── model_only_verifier.py    # Primary signature verifier
│   ├── production_signature_verifier.py  # Production verifier
│   ├── saved_model/      # Pre-trained AI models
│   ├── requirements.txt  # Backend dependencies
│   └── README.md         # Backend documentation
└── test_image/           # Sample signature images for testing
```

## 🚀 Quick Start

### Prerequisites

- **Python 3.8+** with pip
- **Node.js 18+** with npm
- **PyTorch** compatible system
- **Optional**: MongoDB for usage analytics

### Backend Setup

1. Navigate to the API directory:

```bash
cd signature-api
```

2. Create and activate virtual environment (recommended):

```bash
python -m venv venv
# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate
```

3. Install Python dependencies:

```bash
pip install -r requirements.txt
```

4. Start the backend server:

```bash
python app.py
```

The backend will be available at `http://localhost:8000`

### Frontend Setup

1. Navigate to the UI directory:

```bash
cd signature-ui
```

2. Install Node.js dependencies:

```bash
npm install
```

3. Start the development server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:5174`

## ✨ Key Features

### Core Functionality

- **🧠 AI-Powered Verification**: Advanced neural network models trained on signature datasets
- **📊 Similarity Scoring**: Precise similarity metrics with configurable thresholds
- **⚡ Real-time Analysis**: Instant verification results with detailed confidence scores
- **🎯 Model-Only Verification**: Strict model-based verification without fallback calculations

### User Interface

- **🎨 Modern React UI**: Built with React 18, Vite, and Tailwind CSS
- **📱 Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **🖱️ Drag & Drop Upload**: Intuitive image upload with validation
- **📈 Interactive Visualizations**: Real-time similarity gauges and metrics
- **⚙️ Threshold Controls**: Adjustable verification sensitivity

### Technical Features

- **🔄 Multiple Model Support**: Primary and backup model configurations
- **📊 Usage Analytics**: Optional MongoDB integration for tracking
- **🛡️ Error Handling**: Robust error handling with graceful degradation
- **🔧 Demo Mode**: Offline demo functionality when backend is unavailable

## 🤖 AI Models

The system includes multiple pre-trained signature verification models:

- **Primary Model**: `ms_signet_cedarepoch_3.pt` - Main production model
- **Backup Models**:
  - `ms_signet_cedar_mvsignbest_valid_0.9610.pt` - High validation accuracy
  - `ms_signet_cedar_2563.pt` - Alternative model variant
  - Additional model checkpoints for fallback scenarios

### Model Architecture

- **Base**: Custom CNN architecture (Model_2)
- **Input**: Grayscale signature images (150x220 pixels)
- **Output**: 256-dimensional feature embeddings
- **Training**: CEDAR signature dataset with contrastive learning

## 🛠️ Technology Stack

### Backend

- **Framework**: Flask 2.3.3 with CORS support
- **ML/AI**: PyTorch 2.0.1, torchvision 0.15.2
- **Image Processing**: Pillow 10.0.1, NumPy 1.24.3
- **Database**: MongoDB with PyMongo (optional)
- **Utilities**: python-dotenv, requests

### Frontend

- **Framework**: React 18 with Vite build tool
- **Styling**: Tailwind CSS 4.1.13
- **UI Components**: Headless UI, Lucide React icons
- **File Upload**: React Dropzone
- **Visualizations**: Plotly.js for interactive charts
- **HTTP Client**: Axios for API communication

## 📡 API Endpoints

### Core Verification

- `POST /verify` - Signature verification with similarity scoring
  - **Input**: Two signature images (reference and test)
  - **Output**: Similarity score, verification result, confidence metrics

### System Health

- `GET /health` - Backend health check and model status
- `GET /stats` - Usage statistics and analytics (requires MongoDB)

### Request Format

```json
{
  "reference_image": "base64_encoded_image",
  "test_image": "base64_encoded_image",
  "threshold": 0.7
}
```

### Response Format

```json
{
  "similarity_score": 0.85,
  "is_genuine": true,
  "confidence": 0.92,
  "processing_time": 0.234,
  "model_used": "ms_signet_cedarepoch_3.pt"
}
```

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the `signature-api` directory:

```env
# MongoDB Configuration (Optional)
MONGODB_CONNECTION_STRING=mongodb://localhost:27017/
MONGODB_DATABASE=signatureai

# Model Configuration
DEFAULT_MODEL_PATH=saved_model/ms_signet_cedarepoch_3.pt
VERIFICATION_THRESHOLD=0.7

# Server Configuration
FLASK_ENV=production
FLASK_DEBUG=False
```

### Model Configuration

The system automatically selects the best available model:

1. Primary: `ms_signet_cedarepoch_3.pt`
2. Fallback: `ms_signet_cedar_mvsignbest_valid_0.9610.pt`
3. Alternative: `ms_signet_cedar_2563.pt`

## 🧪 Testing

### Sample Images

Test images are provided in the `test_image/` directory:

- `sign1.jpg` / `sign1_enhanced.jpg` - Sample signature pair
- `sign2.jpeg` / `sign2_enhanced.jpg` - Additional test samples

### Running Tests

```bash
# Backend tests
cd signature-api
python test_backend_api.py
python test_backend_model.py
python test_stable_verifier.py

# Frontend tests
cd signature-ui
npm run lint
```

## 🚀 Production Deployment

### Backend Deployment

```bash
# Using Gunicorn (recommended)
cd signature-api
gunicorn -w 4 -k gthread --threads 4 -b 0.0.0.0:8000 app:app

# Or using Flask development server
python app.py
```

### Frontend Deployment

```bash
cd signature-ui
npm run build
# Deploy the dist/ folder to your web server
```

### Docker Deployment (Optional)

```dockerfile
# Example Dockerfile for backend
FROM python:3.9-slim
WORKDIR /app
COPY signature-api/ .
RUN pip install -r requirements.txt
EXPOSE 8000
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "app:app"]
```

## 📊 Performance Metrics

### Model Performance

- **Accuracy**: 96.10% on validation dataset
- **Processing Time**: ~200-500ms per verification
- **Memory Usage**: ~500MB with loaded models
- **Supported Formats**: JPEG, PNG, BMP, TIFF

### System Requirements

- **Minimum RAM**: 2GB
- **Recommended RAM**: 4GB+
- **CPU**: Multi-core recommended for concurrent requests
- **Storage**: 100MB for models + application code

## 🔍 Troubleshooting

### Common Issues

**Model Loading Errors**

```bash
# Verify model files exist
ls signature-api/saved_model/

# Check PyTorch installation
python -c "import torch; print(torch.__version__)"
```

**Frontend Connection Issues**

- Ensure backend is running on port 8000
- Check CORS configuration in Flask app
- Verify API endpoints are accessible

**Performance Issues**

- Enable GPU acceleration if available
- Adjust batch sizes in model configuration
- Monitor memory usage during processing



## Acknowledgments

- **CEDAR Dataset**: Training data for signature verification models
- **PyTorch Community**: Deep learning framework and tools
- **React Community**: Frontend framework and ecosystem
- **Open Source Contributors**: Various libraries and tools used in this project

## 📞 Support

For support and questions:

- Create an issue in the repository
- Check the documentation in individual component README files
- Review the troubleshooting section above

---

**SignatureAI** - Advancing signature verification through artificial intelligence.
