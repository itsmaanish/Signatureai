# AccureIQ Signature Verification - React App

A modern, professional React application for signature verification using the AccureIQ model. This application provides an intuitive interface for uploading and comparing signature images with advanced verification capabilities.

## Features

- **Modern React Interface**: Built with React 18 and Vite for optimal performance
- **Professional UI**: Clean, responsive design with Tailwind CSS
- **Drag & Drop Upload**: Easy image upload with drag-and-drop support
- **Real-time Analysis**: Interactive similarity gauge and detailed metrics
- **Threshold Controls**: Adjustable verification thresholds with professional presets
- **Quality Assessment**: Automatic image quality validation
- **API Integration**: Seamless backend integration with fallback to demo mode
- **Responsive Design**: Works perfectly on desktop, tablet, and mobile devices

## Technology Stack

- **Frontend**: React 18, Vite, Tailwind CSS
- **UI Components**: Lucide React icons, Headless UI
- **File Upload**: React Dropzone
- **Charts**: Plotly.js for interactive visualizations
- **HTTP Client**: Axios for API communication
- **Backend**: Flask with CORS support

## Quick Start

### Prerequisites

- Node.js 18+
- Python 3.8+ (for backend)
- npm or yarn

### Installation

1. **Install Frontend Dependencies**

   ```bash
   npm install
   ```

2. **Install Backend Dependencies**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

### Running the Application

1. **Start the Backend Server**

   ```bash
   cd backend
   python app.py
   ```

   The backend will run on `http://localhost:8000`

2. **Start the Frontend Development Server**

   ```bash
   npm run dev
   ```

   The frontend will run on `http://localhost:5173`

3. **Open your browser** and navigate to `http://localhost:5173`

## Usage

1. **Upload Images**: Drag and drop or click to upload reference and test signature images
2. **Adjust Settings**: Use the settings panel to configure verification threshold
3. **Analyze**: Click "Analyze Signatures" to perform verification
4. **Review Results**: View detailed analysis including similarity score, recommendation, and quality assessment

## Demo Mode

If the backend is unavailable, the application automatically switches to demo mode with mock verification results, allowing you to test the interface without a running backend.
