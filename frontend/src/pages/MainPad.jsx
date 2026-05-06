
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8001/api';
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8001/ws';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const STEP = { WELCOME: 1, SELECT_MODE: 2, SELECT_FRAME: 3, CAPTURING: 4, RESULT: 5, PRINT: 6 };

const PHOTO_TYPES = [
  { id: '4cut', name: '일반샷', desc: '정면을 바라보는 기본 촬영', icon: '👤', shots: 4 },
  { id: 'high', name: '항공샷', desc: '위에서 내려다보는 시원한 구도', icon: '📷', shots: 4 },
  { id: 'multi', name: '와이드샷', desc: '더 넓게, 많은 인원이 함께', icon: '👥', shots: 4 },
  { id: 'orbital', name: '180도샷', desc: '카메라가 좌우로 돌아가는 다이나믹 촬영', icon: '🔄', shots: 1 },
];

const FRAMES = [
  { id: 'minimal', name: '심플 화이트', image: '/frames/minimal.png', bg: '#ffffff', pad: 0,
    templateWidth: 600, templateHeight: 1800,
    slots: [
      { x: 38, y: 190, w: 524, h: 350 },
      { x: 38, y: 560, w: 524, h: 350 },
      { x: 38, y: 930, w: 524, h: 350 },
      { x: 38, y: 1300, w: 524, h: 350 }
    ] },
  { id: 'pink', name: '러블리 핑크', image: '/frames/pink.png', bg: '#ffd6e0', pad: 0,
    templateWidth: 941, templateHeight: 1672,
    slots: [
      { x: 118, y: 171, w: 706, h: 301 },
      { x: 118, y: 514, w: 706, h: 301 },
      { x: 118, y: 857, w: 706, h: 301 },
      { x: 118, y: 1200, w: 706, h: 301 }
    ] },
  { id: 'retro', name: '레트로 필름', image: '/frames/retro.png', bg: '#111111', pad: 0,
    templateWidth: 600, templateHeight: 1800,
    slots: [
      { x: 30, y: 180, w: 540, h: 350 },
      { x: 30, y: 550, w: 540, h: 350 },
      { x: 30, y: 920, w: 540, h: 350 },
      { x: 30, y: 1290, w: 540, h: 350 }
    ] },
  { id: 'blue', name: '블루 글로우', image: '/frames/blue.png', bg: '#c8e0f5', pad: 0,
    templateWidth: 600, templateHeight: 1800,
    slots: [
      { x: 30, y: 180, w: 540, h: 350 },
      { x: 30, y: 550, w: 540, h: 350 },
      { x: 30, y: 920, w: 540, h: 350 },
      { x: 30, y: 1290, w: 540, h: 350 }
    ] },
];

const loadImg = src => new Promise((res, rej) => { 
  const i = new Image(); 
  i.crossOrigin = "anonymous";
  i.onload = () => res(i); 
  i.onerror = () => rej(new Error('Failed to load image')); 
  i.src = src; 
});

async function compositeImages(shots, photoTypeId, frameId) {
  const imgs = await Promise.all(shots.map(s => loadImg(s).catch(() => null)));
  const frame  = FRAMES.find(f => f.id === frameId) || FRAMES[0];
  const PAD = frame.pad || 0, GAP = 10;
  
  let cW = 600, cH = 1800, positions = [];
  let frameImg = null;

  if (frame.image) {
    try {
      frameImg = await loadImg(frame.image);
      // 1. 프레임 PNG의 실제 원본 크기를 기준으로 전체 캔버스 고정
      cW = frameImg.width;
      cH = frameImg.height;
    } catch(e) { console.warn('Frame image load failed', e); }
  }

  if (photoTypeId === '4cut') {
    const tW = frame.templateWidth || 600;
    const tH = frame.templateHeight || 1800;
    if (frame.slots) {
      positions = frame.slots.map(s => ({
        x: s.x * (cW / tW),
        y: s.y * (cH / tH),
        w: s.w * (cW / tW),
        h: s.h * (cH / tH)
      }));
    } else {
      const l = {
        x: cW * (30 / 600),
        y: cH * (180 / 1800),
        w: cW * (540 / 600),
        h: cH * (350 / 1800),
        gap: cH * (20 / 1800)
      };
      positions = [
        { x: l.x, y: l.y, w: l.w, h: l.h },
        { x: l.x, y: l.y + l.h + l.gap, w: l.w, h: l.h },
        { x: l.x, y: l.y + (l.h + l.gap)*2, w: l.w, h: l.h },
        { x: l.x, y: l.y + (l.h + l.gap)*3, w: l.w, h: l.h },
      ];
    }
  } else if (photoTypeId === 'orbital') {
    const lW = cW * (540 / 600);
    const lH = cH * (405 / 1800); // Approximate
    const lX = (cW - lW) / 2;
    const lY = (cH - lH) / 2;
    positions = [{ x:lX, y:lY, w:lW, h:lH }];
  } else {
    // Other layouts default handling...
    const lW = cW * 0.45;
    const lH = cH * 0.2;
    const lX = cW * 0.03;
    const lY = cH * 0.03;
    const gap = cW * 0.04;
    positions = [
      { x: lX,           y: lY,           w: lW, h: lH },
      { x: lX + lW + gap,y: lY,           w: lW, h: lH },
      { x: lX,           y: lY + lH + gap,w: lW, h: lH },
      { x: lX + lW + gap,y: lY + lH + gap,w: lW, h: lH },
    ];
  }

  const canvas = document.createElement('canvas');
  canvas.width = cW; canvas.height = cH;
  const ctx = canvas.getContext('2d');

  // 배경색 채우기
  ctx.fillStyle = frame.bg === 'transparent' ? '#ffffff' : frame.bg;
  ctx.fillRect(0, 0, cW, cH);

  // 3. 사진 레이어를 아래(bottom) 레이어로 먼저 그리기 + overflow:hidden 처리
  imgs.forEach((img, i) => { 
    if (!img) return;
    const p = positions[i] || positions[positions.length-1]; 
    
    // 사진 영역(slot) 밖으로 삐져나가지 않도록 clip 설정 (overflow: hidden)
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    
    // object-fit: cover 알고리즘 적용 (비율 왜곡 없이 맞춤)
    const imgRatio = img.width / img.height;
    const targetRatio = p.w / p.h;
    let sx, sy, sw, sh;
    
    if (imgRatio > targetRatio) {
      sh = img.height;
      sw = sh * targetRatio;
      sx = (img.width - sw) / 2;
      sy = 0;
    } else {
      sw = img.width;
      sh = sw / targetRatio;
      sx = 0;
      sy = (img.height - sh) / 2;
    }
    
    ctx.drawImage(img, sx, sy, sw, sh, p.x, p.y, p.w, p.h); 
    ctx.restore(); // clip 해제
  });

  // 4. 프레임 PNG를 가장 위 레이어(overlay)로 그리기
  // 바둑판 무늬가 PNG에 불투명하게 박혀있는 경우를 대비해, 슬롯 영역을 강제로 투명하게 뚫어줍니다.
  if (frameImg) {
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = cW; frameCanvas.height = cH;
    const fCtx = frameCanvas.getContext('2d');
    fCtx.drawImage(frameImg, 0, 0, cW, cH);
    
    // 사진 영역(slot)을 완전히 투명하게 뚫기 (destination-out)
    fCtx.globalCompositeOperation = 'destination-out';
    positions.forEach(p => {
      fCtx.fillRect(p.x, p.y, p.w, p.h);
    });
    fCtx.globalCompositeOperation = 'source-over';
    
    ctx.drawImage(frameCanvas, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.95);
}

// === 초정밀 스타일 시트 ===
// 폰트 설정은 index.css에 반영된 Pretendard 기준
const S = {
  container: { width: '100vw', height: '100vh', background: '#e2e8f0', display: 'flex', justifyContent: 'center' },
  pad: { 
    width: '100%', maxWidth: '1080px', height: '100%', 
    background: '#f8f9fa', // 시안의 아주 밝은 회백색 배경
    position: 'relative', display: 'flex', flexDirection: 'column', 
    boxShadow: '0 0 50px rgba(0,0,0,0.15)', overflowY: 'auto' 
  },
  
  // Stepper Header
  stepperWrap: { display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 0, padding: '50px 0 30px 0' },
  stepCol: { display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', zIndex: 2, width: 80 },
  stepCircle: (active, past) => ({
    width: active ? 44 : 36, height: active ? 44 : 36, borderRadius: '50%',
    background: active ? '#8b5cf6' : (past ? '#e2e8f0' : '#f1f5f9'),
    color: active ? '#fff' : (past ? '#94a3b8' : '#cbd5e1'),
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 800, fontSize: active ? 18 : 15,
    boxShadow: active ? '0 4px 12px rgba(139,92,246,0.3)' : 'none', transition: 'all 0.3s',
    marginBottom: 8
  }),
  stepLabel: (active, past) => ({ fontSize: 14, fontWeight: active ? 700 : 500, color: active ? '#8b5cf6' : (past ? '#94a3b8' : '#cbd5e1') }),
  stepLine: (past) => ({ width: 60, height: 2, background: past ? '#e2e8f0' : '#f1f5f9', marginTop: 20, margin: '0 10px' }),
  
  // Content Body
  content: { flex: 1, padding: '0 80px', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: 40 },
  title: { fontSize: 58, fontWeight: 800, color: '#7c3aed', marginBottom: 16, textAlign: 'center', letterSpacing: '-1px' },
  subtitle: { fontSize: 26, fontWeight: 500, color: '#64748b', marginBottom: 50, textAlign: 'center' },
  
  // Cards
  card: (selected) => ({
    background: selected ? '#f5f3ff' : '#ffffff',
    border: `2px solid ${selected ? '#8b5cf6' : '#e2e8f0'}`,
    borderRadius: 32, display: 'flex', flexDirection: 'column', alignItems: 'center',
    boxShadow: selected ? '0 12px 30px rgba(139,92,246,0.15)' : '0 4px 16px rgba(0,0,0,0.03)',
    position: 'relative', transition: 'all 0.2s', cursor: 'pointer', overflow: 'hidden'
  }),
  check: {
    position: 'absolute', top: 20, right: 20, width: 36, height: 36, borderRadius: '50%',
    background: '#8b5cf6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 900, zIndex: 10
  },
  
  // Bottom Navigation
  bottomNav: { padding: '40px 80px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30 },
  btnOutline: { padding: '26px 0', fontSize: 26, fontWeight: 700, color: '#8b5cf6', background: '#fff', border: '2px solid #e2e8f0', borderRadius: 24, flex: 1, cursor: 'pointer', display:'flex', justifyContent:'center', alignItems:'center' },
  btnPrimary: { padding: '26px 0', fontSize: 26, fontWeight: 700, color: '#fff', background: '#8b5cf6', border: 'none', borderRadius: 24, flex: 2, boxShadow: '0 8px 24px rgba(139,92,246,0.25)', cursor: 'pointer', display:'flex', justifyContent:'center', alignItems:'center' },
  btnFull: { padding: '34px 0', fontSize: 32, fontWeight: 800, color: '#fff', background: '#8b5cf6', border: 'none', borderRadius: 32, width: '100%', boxShadow: '0 12px 30px rgba(139,92,246,0.3)', cursor: 'pointer', display:'flex', justifyContent:'center', alignItems:'center' },

  // Mini step icons for welcome screen
  miniStepBox: { width: 100, height: 120, borderRadius: 16, border: '2px solid #e2e8f0', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '16px 0', position: 'relative' },
  miniStepNum: { width: 28, height: 28, borderRadius: '50%', background: '#8b5cf6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, position: 'absolute', top: -14, left: '50%', transform: 'translateX(-50%)' }
};

export default function MainPad() {
  const { boothId } = useParams();
  const [step, setStep] = useState(STEP.WELCOME);
  
  const [photoType, setPhotoType] = useState(PHOTO_TYPES[0]);
  const [selectedFrame, setSelectedFrame] = useState('pink');
  
  const [session, setSession] = useState(null);
  const [shotsCaptured, setShotsCaptured] = useState([]); // Array of raw base64 photos
  const [cuts, setCuts] = useState([]); // Array of cuts: { id, thumbnail, photos }
  const [selectedCutIndex, setSelectedCutIndex] = useState(0);
  const [finalImageUrl, setFinalImageUrl] = useState(null);
  const [transparentFrameUrl, setTransparentFrameUrl] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [shotIndex, setShotIndex] = useState(0);
  const [lanIp, setLanIp] = useState(window.location.hostname);

  const selectedCut = cuts[selectedCutIndex] || (cuts.length > 0 ? cuts[0] : null);

  useEffect(() => {
    if (step === STEP.RESULT) {
      console.log("[STEP5] selectedResult =", selectedCut);
      console.log("[STEP5] selectedResult photos =", selectedCut?.photos);
      console.log("[STEP5] selectedResult images =", selectedCut?.images);
      console.log("[STEP5] selectedResult captures =", selectedCut?.captures);
      console.log("[STEP5] photo array length =", selectedCut?.photos?.length);
    }
    if (step === STEP.RESULT && selectedCut) {
      compositeImages(selectedCut.photos, photoType.id, selectedFrame).then(setFinalImageUrl);
    }
  }, [step, selectedCut, photoType, selectedFrame]);

  // 프레임 오버레이용: 바둑판이 박혀있는 경우를 대비해 DOM preview용으로 구멍을 뚫은 프레임 생성
  useEffect(() => {
    const makeTransparentFrame = async () => {
      const frameObj = FRAMES.find(f => f.id === selectedFrame) || FRAMES[0];
      if (!frameObj.image) return;
      try {
        const img = await loadImg(frameObj.image);
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);

        // [USER DIAGNOSTICS] 프레임 PNG 투명 여부 확인 및 크기 확인
        console.log("[FRAME FILE SIZE]", {
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight
        });

        console.log("[FRAME TEMPLATE CONFIG]", {
          width: frameObj.templateWidth || 600,
          height: frameObj.templateHeight || 1800,
          slots: frameObj.slots
        });

        const testPoints = [
          { name: "slot1-center", x: img.width * 0.5, y: img.height * 0.22 },
          { name: "slot2-center", x: img.width * 0.5, y: img.height * 0.40 },
          { name: "slot3-center", x: img.width * 0.5, y: img.height * 0.58 },
          { name: "slot4-center", x: img.width * 0.5, y: img.height * 0.76 },
        ];
        testPoints.forEach(p => {
          const pixel = ctx.getImageData(Math.floor(p.x), Math.floor(p.y), 1, 1).data;
          // console.log("[FRAME ALPHA TEST]", p.name, { ... }) // Optional to keep
        });
        
        ctx.globalCompositeOperation = 'destination-out';
        
        const tW = frameObj.templateWidth || 600;
        const tH = frameObj.templateHeight || 1800;
        const scaleX = img.width / tW;
        const scaleY = img.height / tH;
        
        let positions = [];
        if (frameObj.slots) {
          positions = frameObj.slots.map(s => ({
            x: s.x * scaleX, y: s.y * scaleY, w: s.w * scaleX, h: s.h * scaleY
          }));
        } else {
          const l = { x: 30, y: 180, w: 540, h: 350, gap: 20 };
          for (let i = 0; i < 4; i++) {
            positions.push({ x: l.x * scaleX, y: (l.y + i*(l.h + l.gap)) * scaleY, w: l.w * scaleX, h: l.h * scaleY });
          }
        }
        
        positions.forEach(p => ctx.fillRect(p.x, p.y, p.w, p.h));
        
        ctx.globalCompositeOperation = 'source-over';
        
        setTransparentFrameUrl(c.toDataURL('image/png'));
      } catch (e) {
        console.warn('투명 프레임 생성 실패', e);
        setTransparentFrameUrl(frameObj.image); // fallback
      }
    };
    makeTransparentFrame();
  }, [selectedFrame]);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const ws = useRef(null);

  const videoCallbackRef = useCallback((node) => {
    videoRef.current = node;
    if (node && streamRef.current) node.srcObject = streamRef.current;
  }, []);

  useEffect(() => {
    axios.get(`${API_URL}/server-info`).then(r => { if (r.data?.lan_ip) setLanIp(r.data.lan_ip); }).catch(()=>{});
    ws.current = new WebSocket(`${WS_URL}/booths/${boothId}/devices/9999`);
    return () => { if (ws.current) ws.current.close(); };
  }, [boothId]);

  useEffect(() => {
    if (step === STEP.CAPTURING) startCamera();
    else stopCamera();
  }, [step]);

  const startCamera = async () => {
    try {
      if (streamRef.current) {
        if (videoRef.current) videoRef.current.srcObject = streamRef.current;
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch(e) { console.error('Camera error', e); }
  };

  const stopCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  const captureFrame = () => new Promise(res => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return res(null);
    const c = document.createElement('canvas');
    c.width = video.videoWidth; c.height = video.videoHeight;
    const ctx = c.getContext('2d');
    ctx.translate(c.width, 0); ctx.scale(-1,1);
    ctx.drawImage(video, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', 0.95));
  });

  const handleStartCapture = async () => {
    let sess = null;
    try {
      const r = await axios.post(`${API_URL}/sessions`, { booth_id: parseInt(boothId), mode: photoType.id });
      sess = r.data; setSession(r.data);
      await axios.post(`${API_URL}/sessions/${r.data.id}/start`);
    } catch(e) { console.warn('세션 생성 실패, 로컬 모드로 진행합니다.'); }

    const captured = [];
    for (let i = 0; i < photoType.shots; i++) {
      setShotIndex(i+1);
      for (const n of [3,2,1]) { setCountdown(n); await sleep(1000); }
      setCountdown('📸');
      const frame = await captureFrame();
      if (frame) captured.push(frame);
      await sleep(700); setCountdown(null);
      if (i < photoType.shots - 1) await sleep(400);
    }
    setShotsCaptured(captured);
    
    // Create multiple mock cuts so the user can test thumbnail selection
    // In production, this would be returned from the backend after merging multiple angles
    const mockCuts = [
      { id: 1, thumbnail: captured[0], photos: [captured[0], captured[1], captured[2], captured[3]] },
      { id: 2, thumbnail: captured[1], photos: [captured[1], captured[2], captured[3], captured[0]] },
      { id: 3, thumbnail: captured[2], photos: [captured[2], captured[3], captured[0], captured[1]] },
      { id: 4, thumbnail: captured[3], photos: [captured[3], captured[0], captured[1], captured[2]] },
    ];
    
    setCuts(mockCuts);
    setSelectedCutIndex(0);
    
    setStep(STEP.RESULT);
  };

  const handleUpload = async () => {
    if (finalImageUrl && session) {
      try {
        const blob = await (await fetch(finalImageUrl)).blob();
        const fd = new FormData();
        fd.append('device_id', 0); fd.append('shot_order', 1); fd.append('file', blob, 'result.jpg');
        await axios.post(`${API_URL}/sessions/${session.id}/photos/upload`, fd);
      } catch(e) { console.error(e); }
    }
  };

  const nextStep = () => {
    if (step === STEP.WELCOME) setStep(STEP.SELECT_MODE);
    else if (step === STEP.SELECT_MODE) setStep(STEP.SELECT_FRAME);
    else if (step === STEP.SELECT_FRAME) setStep(STEP.CAPTURING);
    else if (step === STEP.RESULT) {
      handleUpload();
      setStep(STEP.PRINT);
    }
  };

  const prevStep = () => {
    if (step === STEP.SELECT_MODE) setStep(STEP.WELCOME);
    else if (step === STEP.SELECT_FRAME) setStep(STEP.SELECT_MODE);
    else if (step === STEP.CAPTURING) setStep(STEP.SELECT_FRAME);
    else if (step === STEP.RESULT) setStep(STEP.CAPTURING);
  };

  const resetAll = () => {
    setStep(STEP.WELCOME); setShotsCaptured([]); setFinalImageUrl(null);
    setSession(null); setCountdown(null); setShotIndex(0);
  };

  // --- RENDERS ---
  const renderMiniSteps = () => {
    const sList = ['환영', '모드 선택', '프레임 선택', '촬영 준비', '사진 확인', '인쇄/저장'];
    const icons = ['👋', '🔲', '🖼️', '📷', '✨', '🖨️'];
    return (
      <div style={{ display: 'flex', gap: 12, marginTop: 10, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', width: '100%' }}>
        {sList.map((txt, i) => {
          const sId = i + 1;
          const active = step === sId;
          const bg = active ? '#f5f3ff' : '#fff';
          const border = active ? '2px solid #8b5cf6' : '2px solid #e2e8f0';
          return (
            <React.Fragment key={txt}>
              <div style={{ ...S.miniStepBox, background: bg, border: border }}>
                <div style={S.miniStepNum}>{sId}</div>
                <div style={{ fontSize: 32, color: active ? '#8b5cf6' : '#cbd5e1' }}>{icons[i]}</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: active ? '#1e293b' : '#475569' }}>{txt}</div>
              </div>
              {i < 5 && <div style={{ color: '#cbd5e1', fontSize: 24 }}>{'>'}</div>}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const renderStepper = () => {
    const sList = ['환영', '모드 선택', '프레임 선택', '촬영 준비', '사진 확인', '인쇄/저장'];
    return (
      <div style={S.stepperWrap}>
        {sList.map((label, idx) => {
          const sId = idx + 1;
          const active = step === sId;
          const past = sId < step;
          return (
            <React.Fragment key={sId}>
              <div style={S.stepCol}>
                <div style={S.stepCircle(active, past)}>{sId}</div>
                <div style={S.stepLabel(active, past)}>{label}</div>
              </div>
              {idx < sList.length - 1 && <div style={S.stepLine(past)} />}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div style={S.container}>
      <div style={S.pad}>
        {renderStepper()}

        <div style={S.content}>
          {/* 1. WELCOME */}
          {step === STEP.WELCOME && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
              <div style={{...S.title, fontSize: 64, marginTop: 20}}>포토부스 사용 방법</div>
              <div style={S.subtitle}>처음이신가요? 화면 순서대로 따라오세요 💜</div>
              
              {/* 메인 배너 그림 대체 */}
              <div style={{ width: '100%', height: 480, background: 'linear-gradient(135deg, #f5f3ff 0%, #e0e7ff 100%)', borderRadius: 48, boxShadow: '0 12px 40px rgba(139,92,246,0.1)', marginBottom: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '4px solid #fff' }}>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#7c3aed', marginBottom: 40, background: '#fff', padding: '12px 30px', borderRadius: 40 }}>✨ 즐거운 추억을 남겨보세요!</div>
                <div style={{ fontSize: 160 }}>📸</div>
              </div>
              
              <button style={S.btnFull} onClick={nextStep}>시작하기 &nbsp;&nbsp;&nbsp; {'>'}</button>
              
              {/* 하단 플로우 썸네일 */}
              {renderMiniSteps()}
              <div style={{ marginTop: 40, fontSize: 18, color: '#94a3b8', background: '#f1f5f9', padding: '12px 30px', borderRadius: 30 }}>💡 화면을 터치하면 다음 단계로 진행됩니다</div>
            </div>
          )}

          {/* 2. SELECT MODE */}
          {step === STEP.SELECT_MODE && (
            <div style={{ width: '100%' }}>
              <div style={S.title}>촬영 모드 선택</div>
              <div style={S.subtitle}>원하는 촬영 방식을 선택해주세요 💜</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30 }}>
                {PHOTO_TYPES.map(pt => (
                  <div key={pt.id} style={{ ...S.card(photoType.id === pt.id), padding: 0 }} onClick={() => setPhotoType(pt)}>
                    {photoType.id === pt.id && <div style={S.check}>✓</div>}
                    <div style={{ padding: '40px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                      <div style={{ fontSize: 80, marginBottom: 20, background: photoType.id === pt.id ? '#e0e7ff' : '#f1f5f9', width: 140, height: 140, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {pt.icon}
                      </div>
                      <div style={{ fontSize: 32, fontWeight: 800, color: photoType.id === pt.id ? '#7c3aed' : '#1e293b', marginBottom: 12 }}>{pt.name}</div>
                      <div style={{ fontSize: 18, color: '#64748b', textAlign: 'center' }}>{pt.desc}</div>
                    </div>
                    <div style={{ width: '100%', height: 240, background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{color:'#94a3b8'}}>그림 에셋 대체 영역</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. SELECT FRAME */}
          {step === STEP.SELECT_FRAME && (
            <div style={{ width: '100%' }}>
              <div style={S.title}>프레임 선택</div>
              <div style={S.subtitle}>마음에 드는 프레임을 골라주세요 💜</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30 }}>
                {FRAMES.map(fr => (
                  <div key={fr.id} style={{ ...S.card(selectedFrame === fr.id), padding: 30 }} onClick={() => setSelectedFrame(fr.id)}>
                    {selectedFrame === fr.id && <div style={S.check}>✓</div>}
                    <div style={{ width: '100%', height: 400, background: '#f8f9fa', borderRadius: 20, marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {fr.image ? (
                        <img src={fr.image} alt={fr.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={(e) => { e.target.style.display='none'; e.target.nextSibling.style.display='flex'; }} />
                      ) : null}
                      <div style={{ display: fr.image ? 'none' : 'flex', fontSize: 60 }}>🖼️</div>
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800, color: selectedFrame === fr.id ? '#7c3aed' : '#1e293b' }}>{fr.name}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 40, textAlign: 'center', background: '#f1f5f9', display: 'inline-block', padding: '12px 30px', borderRadius: 30, fontSize: 18, color: '#64748b', alignSelf: 'center' }}>💡 프레임은 촬영 후에도 일부 편집할 수 있어요.</div>
            </div>
          )}

          {/* 4. CAPTURING */}
          {step === STEP.CAPTURING && (
            <div style={{ width: '100%' }}>
              <div style={S.title}>촬영 준비</div>
              <div style={S.subtitle}>카메라 위치를 확인하고 포즈를 준비하세요 💜</div>
              
              <div style={{ display: 'flex', gap: 30, height: 600 }}>
                {/* 왼쪽 카메라 영역 */}
                <div style={{ flex: 2, background: '#cbd5e1', borderRadius: 40, overflow: 'hidden', position: 'relative', boxShadow: '0 8px 30px rgba(0,0,0,0.1)' }}>
                  <video ref={videoCallbackRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
                  
                  {/* 가이드 라인 (4컷일 때) */}
                  {photoType.shots === 4 && (
                    <div style={{ position:'absolute', inset:0, pointerEvents:'none' }}>
                      <div style={{ position:'absolute', top:0, bottom:0, left:'50%', width:2, borderLeft: '2px dashed rgba(255,255,255,0.6)' }} />
                      <div style={{ position:'absolute', left:0, right:0, top:'50%', height:2, borderTop: '2px dashed rgba(255,255,255,0.6)' }} />
                    </div>
                  )}

                  {/* Top UI Mockups */}
                  <div style={{ position: 'absolute', top: 24, left: 24, background: '#fff', padding: '12px 24px', borderRadius: 30, fontSize: 18, fontWeight: 700, color: '#475569', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>⚡ 플래시 <span style={{background:'#8b5cf6', color:'#fff', padding:'4px 12px', borderRadius:16, marginLeft:10}}>ON</span></div>
                  <div style={{ position: 'absolute', top: 24, right: 24, background: '#fff', padding: '12px 24px', borderRadius: 30, fontSize: 18, fontWeight: 700, color: '#8b5cf6', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>✈️ {photoType.name} 모드</div>

                  {/* Brightness slider mockup */}
                  <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.95)', padding: '20px 40px', borderRadius: 40, display: 'flex', alignItems: 'center', gap: 20, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
                    <span style={{fontSize: 20, fontWeight: 600}}>☀️ 밝기</span>
                    <div style={{ width: 200, height: 8, background: '#e2e8f0', borderRadius: 4, position: 'relative' }}>
                      <div style={{ width: '60%', height: '100%', background: '#8b5cf6', borderRadius: 4 }} />
                      <div style={{ width: 26, height: 26, background: '#fff', border: '3px solid #8b5cf6', borderRadius: '50%', position: 'absolute', top: '50%', transform: 'translate(-50%, -50%)', left: '60%' }} />
                    </div>
                  </div>

                  {/* Countdown overlay */}
                  {countdown && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)' }}>
                      <div style={{ fontSize: 240, fontWeight: 900, color: '#fff', textShadow: '0 4px 30px rgba(0,0,0,0.5)' }}>{countdown}</div>
                    </div>
                  )}
                </div>

                {/* 오른쪽 안내 영역 */}
                <div style={{ flex: 1, background: '#f5f3ff', borderRadius: 40, padding: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', border: '2px solid #e0e7ff' }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#7c3aed', marginBottom: 40 }}>촬영 안내</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 50, width: '100%', alignItems: 'center' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 16 }}>1. 안내음 후 포즈</div>
                      <div style={{ width: 90, height: 90, borderRadius: '50%', background: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, margin: '0 auto', boxShadow: '0 4px 12px rgba(139,92,246,0.1)' }}>🔊</div>
                    </div>
                    <div style={{ width: '80%', borderTop: '3px dashed #cbd5e1' }} />
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 16 }}>2. 3초 카운트다운</div>
                      <div style={{ width: 90, height: 90, borderRadius: '50%', background: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, margin: '0 auto', fontWeight: 900, color: '#7c3aed', boxShadow: '0 4px 12px rgba(139,92,246,0.1)' }}>3</div>
                    </div>
                    <div style={{ width: '80%', borderTop: '3px dashed #cbd5e1' }} />
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#1e293b', marginBottom: 16 }}>3. 총 {photoType.shots}컷 촬영</div>
                      <div style={{ width: 90, height: 90, borderRadius: '50%', background: '#e0e7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, margin: '0 auto', boxShadow: '0 4px 12px rgba(139,92,246,0.1)' }}>🖼️</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 하단 빈칸 (찍은 사진 갯수 표시용) */}
              <div style={{ display: 'flex', gap: 24, marginTop: 40, justifyContent: 'center' }}>
                {Array.from({ length: photoType.shots }).map((_, i) => {
                  const captured = shotsCaptured[i];
                  return (
                    <div key={i} style={{ width: 120, height: 120, borderRadius: 24, border: captured ? 'none' : '3px dashed #cbd5e1', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
                      {captured ? (
                        <img src={captured} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <div style={{ fontSize: 32, color: '#e2e8f0' }}>📷</div>
                      )}
                      <div style={{ position: 'absolute', top: 12, left: 12, width: 32, height: 32, borderRadius: '50%', background: '#8b5cf6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800 }}>{i+1}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* 5. RESULT */}
          {step === STEP.RESULT && (
            <div style={{ width: '100%' }}>
              <div style={S.title}>사진 확인</div>
              <div style={S.subtitle}>찍은 사진 중 가장 마음에 드는 컷을 확인하세요 💜</div>
              
              <div style={{ display: 'flex', gap: 40, height: 740, justifyContent: 'center' }}>
                {/* 완성된 사진 DOM 기반 Preview (개발자 지시사항 적용) */}
                <div style={{ flex: 1, display: 'flex', justifyContent: 'center', position: 'relative' }}>
                  {(() => {
                    const frameObj = FRAMES.find(f => f.id === selectedFrame) || FRAMES[0];
                    // 프레임 템플릿 원본 기준을 frame config에서 동적으로 가져옴
                    const cw = frameObj.templateWidth || 600; 
                    const ch = frameObj.templateHeight || 1800;
                    const scale = 740 / ch; // 740px 높이에 맞추기 위한 scale
                    const l = frameObj.layout || { x: 30, y: 180, w: 540, h: 350, gap: 20 };
                    const photos = selectedCut ? selectedCut.photos : [];

                    return (
                      <div className="frame-canvas" style={{ 
                        width: '100%', 
                        maxWidth: 740 * (cw / ch), 
                        aspectRatio: `${cw} / ${ch}`, 
                        position: 'relative', 
                        borderRadius: 20, 
                        overflow: 'hidden', 
                        boxShadow: '0 12px 40px rgba(0,0,0,0.1)', 
                        background: '#fff' 
                      }}>
                        {/* 1. 배경 */}
                        <div style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: frameObj.bg === 'transparent' ? '#ffffff' : frameObj.bg }} />
                        
                        {/* 2. 사진 레이어 (photo-slots-layer) */}
                        <div className="photo-slots-layer">
                          {photos.map((photo, i) => {
                            let s = null;
                            if (frameObj.slots && frameObj.slots[i]) {
                              s = frameObj.slots[i];
                            } else {
                              const fallbackLayout = { x: 30, y: 180, w: 540, h: 350, gap: 20 };
                              s = { x: fallbackLayout.x, y: fallbackLayout.y + i * (fallbackLayout.h + fallbackLayout.gap), w: fallbackLayout.w, h: fallbackLayout.h };
                            }
                            
                            return (
                              <div key={`slot-${i}`} className="photo-slot"
                                ref={el => {
                                  if (i === 0 && el && !el.dataset.parentLogged) {
                                    el.dataset.parentLogged = 'true';
                                    setTimeout(() => {
                                      const frameCanvasEl = el.closest('.frame-canvas');
                                      const frameOverlayEl = frameCanvasEl ? frameCanvasEl.querySelector('.frame-overlay') : null;
                                      
                                      if (frameCanvasEl && frameOverlayEl) {
                                        const frameCanvasRect = frameCanvasEl.getBoundingClientRect();
                                        const frameOverlayRect = frameOverlayEl.getBoundingClientRect();
                                        const slotRect = el.getBoundingClientRect();

                                        console.log("[FRAME PARENT CHECK]", {
                                          frameCanvasW: Math.round(frameCanvasRect.width),
                                          frameCanvasH: Math.round(frameCanvasRect.height),
                                          frameOverlayW: Math.round(frameOverlayRect.width),
                                          frameOverlayH: Math.round(frameOverlayRect.height),
                                          slotW: Math.round(slotRect.width),
                                          slotH: Math.round(slotRect.height),
                                          slotParentClass: el.offsetParent?.className,
                                        });
                                      }
                                    }, 100);
                                  }
                                }}
                                style={{
                                position: 'absolute',
                                left: `${(s.x / cw) * 100}%`,
                                top: `${(s.y / ch) * 100}%`,
                                width: `${(s.w / cw) * 100}%`,
                                height: `${(s.h / ch) * 100}%`,
                                overflow: 'hidden',
                                zIndex: 1
                              }}>
                                {/* 사진을 감싸는 추가 wrapper (대표님 지시사항) */}
                                <div style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'hidden' }}>
                                  {photo && <img src={photo} alt="" className="preview-img-slot" style={{ 
                                    display: 'block', 
                                    width: '100%', 
                                    height: '100%', 
                                    minWidth: '100%', 
                                    minHeight: '100%', 
                                    maxWidth: 'none', 
                                    maxHeight: 'none', 
                                    objectFit: 'cover', 
                                    objectPosition: 'center' 
                                  }} />}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* 3. 프레임 레이어 (가장 위 Overlay - 사진의 엣지를 덮어서 깔끔하게 처리) */}
                        <img src={transparentFrameUrl || frameObj.image} alt="frame" className="frame-overlay"
                          onLoad={(e) => {
                            const el = e.target;
                            if (!el.dataset.logged) {
                              el.dataset.logged = 'true';
                              const rect = el.getBoundingClientRect();
                              console.log("[FRAME FILE SIZE]", {
                                naturalWidth: el.naturalWidth,
                                naturalHeight: el.naturalHeight
                              });
                              console.log("[FRAME TEMPLATE CONFIG]", {
                                templateWidth: cw,
                                templateHeight: ch,
                                slots: frameObj.slots
                              });
                              if (frameObj.slots) {
                                frameObj.slots.forEach((slot, index) => {
                                  console.log(`[SLOT PERCENT CHECK] index=${index} left=${((slot.x / cw) * 100).toFixed(2)}% top=${((slot.y / ch) * 100).toFixed(2)}% width=${((slot.w / cw) * 100).toFixed(2)}% height=${((slot.h / ch) * 100).toFixed(2)}%`);
                                });
                              }
                            }
                          }}
                          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }} />
                      </div>
                    );
                  })()}
                  <div style={{ position: 'absolute', bottom: 10, right: 30, width: 70, height: 70, borderRadius: '50%', background: '#8b5cf6', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, fontWeight: 900, boxShadow: '0 6px 20px rgba(139,92,246,0.4)' }}>✓</div>
                </div>
                
                {/* 꾸미기 옵션 */}
                <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignContent: 'start' }}>
                  {[{t:'밝기', i:'☀️'}, {t:'필터', i:'🎨'}, {t:'스티커', i:'😊'}, {t:'문구 추가', i:'Aa'}].map(op => (
                    <div key={op.t} style={{ background: '#fff', borderRadius: 32, padding: '40px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '2px solid #f1f5f9', boxShadow: '0 8px 24px rgba(0,0,0,0.03)' }}>
                      <div style={{ fontSize: 50, marginBottom: 16 }}>{op.i}</div>
                      <div style={{ fontSize: 24, fontWeight: 700, color: '#1e293b' }}>{op.t}</div>
                    </div>
                  ))}
                  
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', marginTop: 30, color: '#64748b', fontSize: 20, fontWeight: 600 }}>✨ 다른 컷 보기 ✨</div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 15, justifyContent: 'center' }}>
                    {cuts.map((cut, i) => (
                      <div key={i} onClick={() => setSelectedCutIndex(i)} style={{ width: 90, height: 120, borderRadius: 12, overflow: 'hidden', border: i === selectedCutIndex ? '4px solid #8b5cf6' : '2px solid #e2e8f0', position: 'relative', cursor: 'pointer' }}>
                        <img src={cut.thumbnail} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                        {i === selectedCutIndex && <div style={{ position: 'absolute', bottom: -5, right: -5, width: 28, height: 28, borderRadius: '50%', background: '#8b5cf6', color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. PRINT / SAVE */}
          {step === STEP.PRINT && (
            <div style={{ width: '100%' }}>
              <div style={S.title}>인쇄 및 저장 완료</div>
              <div style={S.subtitle}>사진을 출력하거나 QR로 저장할 수 있어요 💜</div>
              
              <div style={{ display: 'flex', gap: 50, height: 740, justifyContent: 'center' }}>
                <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                  <img src={finalImageUrl} alt="result" style={{ height: '100%', objectFit: 'contain', borderRadius: 20, boxShadow: '0 12px 40px rgba(0,0,0,0.15)' }} />
                </div>
                
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 40 }}>
                  <div style={{ background: '#f5f3ff', borderRadius: 40, padding: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', border: '2px solid #e0e7ff', boxShadow: '0 12px 30px rgba(139,92,246,0.1)' }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: '#7c3aed', marginBottom: 30 }}>QR로 저장</div>
                    {session ? (
                      <div style={{ background: '#fff', padding: 20, borderRadius: 24, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}>
                        <QRCodeSVG value={`http://${lanIp}:8001/download/${session.id}`} size={260} />
                      </div>
                    ) : (
                      <div style={{ width: 260, height: 260, background: '#e2e8f0', borderRadius: 24 }} />
                    )}
                    <div style={{ marginTop: 30, fontSize: 36 }}>💜</div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* 하단 네비게이션 */}
        {step !== STEP.WELCOME && step !== STEP.PRINT && (
          <div style={S.bottomNav}>
            <button style={S.btnOutline} onClick={prevStep}>{'< '} 이전</button>
            {step === STEP.CAPTURING ? (
              <button style={S.btnPrimary} onClick={handleStartCapture} disabled={countdown !== null}>
                {countdown !== null ? '촬영 중...' : '촬영 시작 >'}
              </button>
            ) : step === STEP.RESULT ? (
              <button style={S.btnPrimary} onClick={nextStep}>확정하기 {'>'}</button>
            ) : (
              <button style={S.btnPrimary} onClick={nextStep}>다음 {'>'}</button>
            )}
          </div>
        )}

        {step === STEP.SELECT_MODE && (
          <div style={{ paddingBottom: 40 }}>
            {renderMiniSteps()}
            <div style={{ marginTop: 30, textAlign: 'center', fontSize: 18, color: '#94a3b8' }}>
               💡 추천: 친구와 함께라면 항공샷도 재미있어요!
            </div>
          </div>
        )}

        {/* STEP.PRINT 전용 하단 */}
        {step === STEP.PRINT && (
          <div style={{ ...S.bottomNav, flexDirection: 'column', gap: 24, paddingBottom: 60 }}>
            <div style={{ display: 'flex', gap: 30, width: '100%' }}>
              <button style={{ ...S.btnOutline, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }} onClick={resetAll}><span style={{fontSize:28}}>🏠</span> 처음으로</button>
              <button style={{ ...S.btnPrimary, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }} onClick={resetAll}><span style={{fontSize:28}}>✔️</span> 완료</button>
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#7c3aed', background: '#f5f3ff', padding: '24px 50px', borderRadius: 50, marginTop: 10, border: '2px solid #e0e7ff' }}>
              🎉 즐거운 추억이 저장되었어요! 💜
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
