import React from 'react';
import ReactDOM from 'react-dom/client';
import DeployTrackApp from './DeployTrackApp.jsx';
import './deploytrack.css';
import './list-controls.css';
import './typography.css';
import './operations.css';
import './enterprise.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><DeployTrackApp/></React.StrictMode>,
);
