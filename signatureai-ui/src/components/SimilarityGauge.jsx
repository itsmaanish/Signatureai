import Plot from 'react-plotly.js';

const SimilarityGauge = ({ score, threshold }) => {
  const data = [
    {
      type: 'indicator',
      mode: 'gauge+number+delta',
      value: score,
      domain: { x: [0, 1], y: [0, 1] },
      title: { text: 'Similarity Score', font: { size: 16 } },
      delta: { 
        reference: threshold, 
        increasing: { color: 'green' }, 
        decreasing: { color: 'red' },
        font: { size: 14 }
      },
      gauge: {
        axis: { range: [0, 1], tickwidth: 1, tickcolor: 'darkblue' },
        bar: { color: 'darkblue' },
        bgcolor: 'white',
        borderwidth: 2,
        bordercolor: 'gray',
        steps: [
          { range: [0, threshold], color: 'lightgray' },
          { range: [threshold, 1], color: 'lightgreen' }
        ],
        threshold: {
          line: { color: 'red', width: 4 },
          thickness: 0.75,
          value: threshold
        }
      }
    }
  ];

  const layout = {
    width: 400,
    height: 300,
    margin: { t: 25, r: 25, l: 25, b: 25 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { color: 'black', family: 'Arial, sans-serif' }
  };

  const config = {
    displayModeBar: false,
    responsive: true
  };

  return (
    <div className="flex justify-center">
      <Plot
        data={data}
        layout={layout}
        config={config}
      />
    </div>
  );
};

export default SimilarityGauge;
