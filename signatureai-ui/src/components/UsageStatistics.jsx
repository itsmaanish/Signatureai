import React, { useState, useEffect } from 'react';
import { getUserStatistics, getUserHistory } from '../services/api';

const UsageStatistics = ({ isAuthenticated, token }) => {
  const [statistics, setStatistics] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchStatistics();
    }
  }, [isAuthenticated, token]);

  const fetchStatistics = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/user/statistics', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        setStatistics(data.statistics);
      } else {
        setError(data.error || 'Failed to fetch statistics');
      }
    } catch (err) {
      setError('Network error while fetching statistics');
      console.error('Statistics fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/user/history?limit=20', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.status === 'success') {
        setHistory(data.history);
        setShowHistory(true);
      } else {
        setError(data.error || 'Failed to fetch history');
      }
    } catch (err) {
      setError('Network error while fetching history');
      console.error('History fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString();
  };

  const getSuccessRate = () => {
    if (!statistics || statistics.total_verifications === 0) return 0;
    return ((statistics.successful_verifications / statistics.total_verifications) * 100).toFixed(1);
  };

  if (!isAuthenticated) {
    return (
      <div className="usage-statistics">
        <div className="stats-card">
          <h3>📊 Usage Statistics</h3>
          <p>Please log in to view your usage statistics.</p>
        </div>
      </div>
    );
  }

  if (loading && !statistics) {
    return (
      <div className="usage-statistics">
        <div className="stats-card">
          <h3>📊 Usage Statistics</h3>
          <div className="loading">Loading statistics...</div>
        </div>
      </div>
    );
  }

  if (error && !statistics) {
    return (
      <div className="usage-statistics">
        <div className="stats-card">
          <h3>📊 Usage Statistics</h3>
          <div className="error">
            <p>⚠️ {error}</p>
            <button onClick={fetchStatistics} className="retry-button">
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="usage-statistics">
      <div className="stats-card">
        <h3>📊 Your Usage Statistics</h3>
        
        {statistics && (
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{statistics.total_verifications || 0}</div>
              <div className="stat-label">Total Verifications</div>
            </div>
            
            <div className="stat-item">
              <div className="stat-value">{statistics.successful_verifications || 0}</div>
              <div className="stat-label">Successful</div>
            </div>
            
            <div className="stat-item">
              <div className="stat-value">{statistics.failed_verifications || 0}</div>
              <div className="stat-label">Failed</div>
            </div>
            
            <div className="stat-item">
              <div className="stat-value">{getSuccessRate()}%</div>
              <div className="stat-label">Success Rate</div>
            </div>
          </div>
        )}
        
        <div className="stats-details">
          <div className="detail-row">
            <span className="detail-label">First Verification:</span>
            <span className="detail-value">{formatDate(statistics?.first_verification)}</span>
          </div>
          <div className="detail-row">
            <span className="detail-label">Last Verification:</span>
            <span className="detail-value">{formatDate(statistics?.last_verification)}</span>
          </div>
        </div>
        
        <div className="stats-actions">
          <button 
            onClick={fetchStatistics} 
            className="refresh-button"
            disabled={loading}
          >
            🔄 Refresh
          </button>
          
          <button 
            onClick={fetchHistory} 
            className="history-button"
            disabled={loading}
          >
            📋 View History
          </button>
        </div>
      </div>
      
      {showHistory && (
        <div className="history-card">
          <div className="history-header">
            <h4>📋 Recent Verification History</h4>
            <button 
              onClick={() => setShowHistory(false)}
              className="close-button"
            >
              ✕
            </button>
          </div>
          
          {history.length === 0 ? (
            <p>No verification history found.</p>
          ) : (
            <div className="history-list">
              {history.map((item, index) => (
                <div key={item._id || index} className="history-item">
                  <div className="history-main">
                    <span className={`status ${item.verification_result?.status}`}>
                      {item.verification_result?.prediction || 'Unknown'}
                    </span>
                    <span className="timestamp">
                      {formatDate(item.timestamp)}
                    </span>
                  </div>
                  <div className="history-details">
                    <span>Score: {(item.verification_result?.similarity_score || 0).toFixed(3)}</span>
                    <span>Time: {(item.processing_time || 0).toFixed(2)}s</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      
      <style jsx>{`
        .usage-statistics {
          margin: 20px 0;
        }
        
        .stats-card, .history-card {
          background: white;
          border-radius: 12px;
          padding: 24px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          margin-bottom: 20px;
        }
        
        .stats-card h3 {
          margin: 0 0 20px 0;
          color: #333;
          font-size: 1.2em;
        }
        
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: 16px;
          margin-bottom: 20px;
        }
        
        .stat-item {
          text-align: center;
          padding: 16px;
          background: #f8f9fa;
          border-radius: 8px;
        }
        
        .stat-value {
          font-size: 2em;
          font-weight: bold;
          color: #007bff;
          margin-bottom: 4px;
        }
        
        .stat-label {
          font-size: 0.9em;
          color: #666;
        }
        
        .stats-details {
          margin-bottom: 20px;
        }
        
        .detail-row {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #eee;
        }
        
        .detail-label {
          font-weight: 500;
          color: #666;
        }
        
        .detail-value {
          color: #333;
        }
        
        .stats-actions {
          display: flex;
          gap: 12px;
        }
        
        .refresh-button, .history-button, .retry-button, .close-button {
          padding: 8px 16px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 0.9em;
          transition: background-color 0.2s;
        }
        
        .refresh-button {
          background: #007bff;
          color: white;
        }
        
        .refresh-button:hover {
          background: #0056b3;
        }
        
        .history-button {
          background: #28a745;
          color: white;
        }
        
        .history-button:hover {
          background: #1e7e34;
        }
        
        .retry-button {
          background: #ffc107;
          color: #212529;
        }
        
        .close-button {
          background: #dc3545;
          color: white;
          padding: 4px 8px;
          font-size: 0.8em;
        }
        
        .loading, .error {
          text-align: center;
          padding: 20px;
          color: #666;
        }
        
        .error {
          color: #dc3545;
        }
        
        .history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }
        
        .history-header h4 {
          margin: 0;
          color: #333;
        }
        
        .history-list {
          max-height: 300px;
          overflow-y: auto;
        }
        
        .history-item {
          padding: 12px;
          border: 1px solid #eee;
          border-radius: 6px;
          margin-bottom: 8px;
        }
        
        .history-main {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 4px;
        }
        
        .status {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 0.8em;
          font-weight: bold;
        }
        
        .status.success {
          background: #d4edda;
          color: #155724;
        }
        
        .timestamp {
          font-size: 0.8em;
          color: #666;
        }
        
        .history-details {
          display: flex;
          gap: 16px;
          font-size: 0.8em;
          color: #666;
        }
        
        button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};

export default UsageStatistics;
