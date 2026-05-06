import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

const API_URL = 'http://localhost:8001/api';
const WS_URL = 'ws://localhost:8001/ws';

function CameraPad() {
  const { boothId } = useParams();
  
  // Setup State
  const [isRegistered, setIsRegistered] = useState(false);
  const [device, setDevice] = useState(null);
  
  // Form State
  const [deviceName, setDeviceName] = useState('');
  const [role, setRole] = useState('camera'); // camera, aerial, orbit
  const [angle, setAngle] = useState('center');
  const [angleOrder, setAngleOrder] = useState(3);
  
  // Camera selection state
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  // Initial camera request to get labels
  useEffect(() => {
    async function getCameras() {
      try {
        // Request permission first so device labels are not blank
        const testStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputDevices = devices.filter(d => d.kind === 'videoinput');
        setVideoDevices(videoInputDevices);
        if (videoInputDevices.length > 0) {
          setSelectedDeviceId(videoInputDevices[0].deviceId);
        }
        testStream.getTracks().forEach(track => track.stop());
      } catch (e) {
        console.error('Error fetching devices', e);
      }
    }
    getCameras();
  }, []);
  
  // Camera State
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const ws = useRef(null);
  const streamingInterval = useRef(null);
  
  const [status, setStatus] = useState('대기 중');
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    if (isRegistered && device) {
      startCamera();
      connectWebSocket();
    }
    return () => {
      if (ws.current) ws.current.close();
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(track => track.stop());
      }
    };
  }, [isRegistered, device]);

  const registerDevice = async () => {
    try {
      const res = await axios.post(`${API_URL}/devices/register`, {
        booth_id: parseInt(boothId),
        device_name: deviceName,
        device_role: role,
        angle_name: angle,
        angle_order: parseInt(angleOrder)
      });
      setDevice(res.data);
      setIsRegistered(true);
    } catch (error) {
      console.error(error);
      alert('기기 등록 실패');
    }
  };

  const [hasCamera, setHasCamera] = useState(true);

  const startCamera = async () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    try {
      const constraints = {
        video: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setHasCamera(true);
      }
    } catch (error) {
      console.error('Error accessing camera', error);
      setHasCamera(false);
      // Status will be updated by websocket, so we don't set error status here to allow flow to continue
    }
  };

  useEffect(() => {
    if (isRegistered && device) {
      startCamera();
    }
  }, [selectedDeviceId]);

  // Video Streaming to Main Pad
  const startStreaming = () => {
    if (streamingInterval.current) clearInterval(streamingInterval.current);
    streamingInterval.current = setInterval(() => {
      if (!ws.current || ws.current.readyState !== WebSocket.OPEN) return;
      if (!videoRef.current || !videoRef.current.videoWidth) return;
      
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = (video.videoHeight / video.videoWidth) * 320;
      
      const ctx = canvas.getContext('2d');
      // Flip horizontally to match the mirrored video tag
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const frameData = canvas.toDataURL('image/jpeg', 0.4);
      ws.current.send(JSON.stringify({
        event: 'video_frame',
        frame: frameData
      }));
    }, 100); // 10 FPS
  };

  const connectWebSocket = () => {
    ws.current = new WebSocket(`${WS_URL}/booths/${boothId}/devices/${device.id}`);
    
    ws.current.onopen = () => {
      console.log('WS Connected');
      setStatus('연결됨 - 촬영 명령 대기 중');
      startStreaming(); // WebSocket이 열리면 스트리밍 시작
    };

    ws.current.onmessage = async (event) => {
      const data = JSON.parse(event.data);
      console.log('WS Event:', data);
      
      if (data.event === 'start_capture') {
        handleCaptureSequence(data.session_id, data.mode);
      }
    };
    
    ws.current.onclose = () => {
      setStatus('서버 연결 끊김. 재연결 시도 중...');
      setTimeout(connectWebSocket, 3000);
    };
  };

  const handleCaptureSequence = async (sessionId, mode) => {
    setStatus('촬영 준비!');
    // 3 seconds countdown
    for (let i = 3; i > 0; i--) {
      setCountdown(i);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    setCountdown('찰칵!');
    
    // Capture photo
    const blob = await capturePhoto();
    if (blob) {
      await uploadPhoto(sessionId, blob);
    }
    
    setTimeout(() => {
      setCountdown(null);
      setStatus('연결됨 - 촬영 명령 대기 중');
    }, 1500);
  };

  const capturePhoto = () => {
    return new Promise((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        resolve(null);
        return;
      }
      
      const ctx = canvas.getContext('2d');
      
      if (!hasCamera || !videoRef.current || !videoRef.current.videoWidth) {
        // Fallback: draw a colored rectangle with text if no camera
        canvas.width = 1920;
        canvas.height = 1080;
        ctx.fillStyle = '#' + Math.floor(Math.random()*16777215).toString(16);
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'white';
        ctx.font = '100px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`Device: ${device.device_name}`, canvas.width/2, canvas.height/2);
      } else {
        const video = videoRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
      
      canvas.toBlob((blob) => {
        resolve(blob);
      }, 'image/jpeg', 0.95);
    });
  };

  const uploadPhoto = async (sessionId, blob) => {
    setStatus('사진 업로드 중...');
    const formData = new FormData();
    formData.append('device_id', device.id);
    // For MVP we just use 1 as shot_order since it's a single shot per command 
    // (except for 4-cut where it should be managed sequentially)
    formData.append('shot_order', 1);
    formData.append('file', blob, 'capture.jpg');
    
    try {
      await axios.post(`${API_URL}/sessions/${sessionId}/photos/upload`, formData);
      setStatus('업로드 완료!');
      
      if (ws.current) {
        ws.current.send(JSON.stringify({
          event: 'capture_done',
          session_id: sessionId
        }));
      }
    } catch (error) {
      console.error('Upload failed', error);
      setStatus('업로드 실패');
    }
  };

  if (!isRegistered) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="glass p-8 rounded-2xl w-full max-w-md">
          <h2 className="text-2xl font-bold mb-6 text-center">카메라 패드 설정</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm mb-1 text-slate-300">기기 이름</label>
              <input 
                type="text" 
                value={deviceName} onChange={e => setDeviceName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 focus:border-indigo-500 outline-none"
                placeholder="예: PAD-01"
              />
            </div>
            
            <div>
              <label className="block text-sm mb-1 text-slate-300">역할</label>
              <select 
                value={role} onChange={e => setRole(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 outline-none"
              >
                <option value="camera">기본 카메라</option>
                <option value="aerial">항공샷용</option>
                <option value="orbit">180도 오비탈용</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm mb-1 text-slate-300">위치/각도 이름</label>
              <input 
                type="text" 
                value={angle} onChange={e => setAngle(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 outline-none"
                placeholder="예: left_90, center, aerial"
              />
            </div>
            
            <div>
              <label className="block text-sm mb-1 text-slate-300">촬영 순서 (숫자)</label>
              <input 
                type="number" 
                value={angleOrder} onChange={e => setAngleOrder(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 outline-none"
              />
            </div>
            
            <div>
              <label className="block text-sm mb-1 text-slate-300">사용할 카메라 선택</label>
              <select 
                value={selectedDeviceId} onChange={e => setSelectedDeviceId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded p-3 outline-none focus:border-indigo-500"
              >
                {videoDevices.map(device => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Camera ${device.deviceId.substring(0,5)}...`}
                  </option>
                ))}
              </select>
            </div>
            
            <button 
              onClick={registerDevice}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-lg mt-4"
            >
              기기 등록 및 촬영 대기
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-black relative flex items-center justify-center overflow-hidden">
      {hasCamera ? (
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted 
          className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]"
        />
      ) : (
        <div className="absolute inset-0 w-full h-full bg-slate-800 flex items-center justify-center flex-col">
          <div className="text-6xl mb-4">📷🚫</div>
          <div className="text-xl text-slate-400">카메라를 찾을 수 없습니다</div>
          <div className="text-sm text-slate-500 mt-2">(테스트용 더미 이미지가 전송됩니다)</div>
        </div>
      )}
      <canvas ref={canvasRef} className="hidden" />
      
      {/* HUD (Heads Up Display) Overlay */}
      <div className="absolute inset-0 z-10 flex flex-col justify-between p-6 pointer-events-none">
        <div className="flex justify-between items-start">
          <div className="bg-black/50 backdrop-blur px-4 py-2 rounded-lg text-white font-mono text-sm border border-white/10 flex flex-col gap-2">
            <div>
               <span className="font-bold">{device.device_name}</span> ({device.device_role})
            </div>
            <div className="text-emerald-400">STATUS: {status}</div>
            <div className="mt-2 pt-2 border-t border-white/20 pointer-events-auto">
              <label className="text-xs text-slate-300 block mb-1">카메라 전환:</label>
              <select 
                value={selectedDeviceId} 
                onChange={e => setSelectedDeviceId(e.target.value)}
                className="bg-black/70 text-white text-xs border border-white/30 rounded p-1 w-full outline-none"
              >
                {videoDevices.map(device => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Camera ${device.deviceId.substring(0,5)}...`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
      
      {countdown && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="text-[15rem] font-bold text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.8)] animate-pulse">
            {countdown}
          </div>
        </div>
      )}
    </div>
  );
}

export default CameraPad;
