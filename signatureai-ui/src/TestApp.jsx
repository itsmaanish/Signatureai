function TestApp() {
  return (
    <div style={{ padding: '20px', fontFamily: 'Arial, sans-serif' }}>
      <h1>🧪 React Test App</h1>
      <p>If you can see this, React is working!</p>
      <button onClick={() => alert('React is working!')}>
        Click me to test React
      </button>
    </div>
  );
}

export default TestApp;
