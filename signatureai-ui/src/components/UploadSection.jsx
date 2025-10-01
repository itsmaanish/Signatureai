import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, FileImage, Loader2, RotateCcw } from 'lucide-react';

const ImageUploadArea = ({ 
  title, 
  image, 
  onImageChange, 
  accept = { 'image/*': ['.png', '.jpg', '.jpeg', '.bmp', '.tiff'] }
}) => {
  const [dragOver, setDragOver] = useState(false);

  const onDrop = (acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      const imageUrl = URL.createObjectURL(file);
      onImageChange({
        file,
        url: imageUrl,
        name: file.name,
        size: file.size,
        type: file.type
      });
    }
    setDragOver(false);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple: false,
    onDragEnter: () => setDragOver(true),
    onDragLeave: () => setDragOver(false)
  });

  const removeImage = (e) => {
    e.stopPropagation();
    if (image?.url) {
      URL.revokeObjectURL(image.url);
    }
    onImageChange(null);
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-gray-900">{title}</h3>
      
      <div
        {...getRootProps()}
        className={`upload-area cursor-pointer ${
          isDragActive || dragOver ? 'dragover' : ''
        } ${image ? 'border-solid border-green-300 bg-green-50' : ''}`}
      >
        <input {...getInputProps()} />
        
        {!image ? (
          <div className="space-y-4">
            <Upload className="mx-auto h-12 w-12 text-gray-400" />
            <div>
              <p className="text-lg font-medium text-gray-900">
                {isDragActive ? 'Drop the image here' : 'Upload signature image'}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                Drag and drop or click to select
              </p>
              <p className="text-xs text-gray-400 mt-2">
                Supports PNG, JPG, JPEG, BMP, TIFF
              </p>
            </div>
          </div>
        ) : (
          <div className="relative">
            <button
              onClick={removeImage}
              className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>
            
            <img
              src={image.url}
              alt={title}
              className="max-h-64 mx-auto rounded-lg shadow-md"
            />
            
            <div className="mt-4 p-3 bg-white rounded-lg border border-gray-200">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <FileImage className="h-4 w-4" />
                <span className="font-medium">{image.name}</span>
              </div>
              <div className="mt-1 text-xs text-gray-500">
                <span>{(image.size / 1024).toFixed(1)} KB</span>
                <span className="mx-2">•</span>
                <span>{image.type}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const UploadSection = ({
  referenceImage,
  testImage,
  onReferenceImageChange,
  onTestImageChange,
  onAnalyze,
  onReset,
  isAnalyzing,
  disabled
}) => {
  return (
    <div className="card p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <ImageUploadArea
          title="Reference Signature"
          image={referenceImage}
          onImageChange={onReferenceImageChange}
        />
        
        <ImageUploadArea
          title="Test Signature"
          image={testImage}
          onImageChange={onTestImageChange}
        />
      </div>
      
      <div className="mt-8 flex justify-center space-x-4">
        <button
          onClick={onAnalyze}
          disabled={disabled || isAnalyzing}
          className={`btn-primary flex items-center space-x-2 px-8 py-3 text-lg ${
            disabled || isAnalyzing 
              ? 'opacity-50 cursor-not-allowed' 
              : 'hover:shadow-lg transform hover:scale-105'
          } transition-all duration-200`}
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Analyzing Signatures...</span>
            </>
          ) : (
            <>
              <FileImage className="h-5 w-5" />
              <span>Analyze Signatures</span>
            </>
          )}
        </button>
        
        <button
          onClick={onReset}
          disabled={isAnalyzing}
          className="btn-secondary flex items-center space-x-2 px-6 py-3"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
};

export default UploadSection;
