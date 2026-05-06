import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Admin from './pages/Admin';
import MainPad from './pages/MainPad';
import CameraPad from './pages/CameraPad';
import Download from './pages/Download';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-slate-900 text-slate-50 selection:bg-indigo-500/30">
        <Routes>
          <Route path="/" element={<Navigate to="/admin" replace />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/booth/:boothId/main" element={<MainPad />} />
          <Route path="/booth/:boothId/camera" element={<CameraPad />} />
          <Route path="/download/:token" element={<Download />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
