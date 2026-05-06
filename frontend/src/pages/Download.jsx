import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Download as DownloadIcon, Image as ImageIcon, Loader2, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';

const BACKEND_HOST = window.location.hostname;
const API_URL = `http://${BACKEND_HOST}:8001/api`;

function Download() {
  const { token } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await fetch(`${API_URL}/sessions/by-token/${token}`);
        if (!res.ok) throw new Error('세션을 찾을 수 없습니다.');
        const data = await res.json();
        setSession(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, [token]);

  const downloadFile = async (url, filename) => {
    try {
      const res = await fetch(`http://${BACKEND_HOST}:8001${url}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      alert('다운로드에 실패했습니다.');
    }
  };

  const downloadAll = async () => {
    if (!session?.photo_urls) return;
    for (let i = 0; i < session.photo_urls.length; i++) {
      await downloadFile(session.photo_urls[i], `photo_${i + 1}.jpg`);
      await new Promise(r => setTimeout(r, 300));
    }
  };

  const photos = session?.photo_urls || [];

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '24px 16px',
      fontFamily: "'Inter', sans-serif",
      color: 'white'
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        width: '100%',
        maxWidth: '480px',
        textAlign: 'center',
        marginBottom: '24px'
      }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          background: 'rgba(255,255,255,0.08)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: '50px',
          padding: '6px 16px',
          fontSize: '13px',
          color: 'rgba(255,255,255,0.6)',
          marginBottom: '12px'
        }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
          촬영 완료
        </div>
        <h1 style={{ fontSize: '28px', fontWeight: '900', margin: '0 0 6px', letterSpacing: '-0.5px' }}>
          내 사진 받기 📸
        </h1>
        <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
          촬영 후 7일 이내 다운로드 가능합니다
        </p>
      </div>

      {/* Card */}
      <div style={{
        width: '100%',
        maxWidth: '480px',
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: '28px',
        overflow: 'hidden',
        boxShadow: '0 32px 80px rgba(0,0,0,0.5)'
      }}>

        {/* Photo Preview */}
        <div style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '4/3',
          background: 'rgba(0,0,0,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: 'rgba(255,255,255,0.4)' }}>
              <Loader2 style={{ width: '40px', height: '40px', animation: 'spin 1s linear infinite' }} />
              <span style={{ fontSize: '14px' }}>사진 불러오는 중...</span>
              <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
            </div>
          ) : error ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: '#f87171', padding: '24px', textAlign: 'center' }}>
              <AlertCircle style={{ width: '40px', height: '40px' }} />
              <span style={{ fontSize: '15px', fontWeight: '600' }}>{error}</span>
              <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>QR코드를 다시 스캔해보세요</span>
            </div>
          ) : photos.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: 'rgba(255,255,255,0.3)' }}>
              <ImageIcon style={{ width: '48px', height: '48px' }} />
              <span style={{ fontSize: '14px' }}>사진이 아직 업로드되지 않았습니다</span>
            </div>
          ) : (
            <>
              <img
                src={`http://${BACKEND_HOST}:8001${photos[currentIndex]}`}
                alt={`사진 ${currentIndex + 1}`}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
              {/* Photo counter badge */}
              {photos.length > 1 && (
                <div style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  background: 'rgba(0,0,0,0.6)',
                  backdropFilter: 'blur(8px)',
                  borderRadius: '20px',
                  padding: '4px 12px',
                  fontSize: '13px',
                  fontWeight: '600'
                }}>
                  {currentIndex + 1} / {photos.length}
                </div>
              )}
              {/* Navigation arrows */}
              {photos.length > 1 && (
                <>
                  <button
                    onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
                    disabled={currentIndex === 0}
                    style={{
                      position: 'absolute', left: '12px',
                      background: 'rgba(0,0,0,0.5)', border: 'none', borderRadius: '50%',
                      width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: currentIndex === 0 ? 'not-allowed' : 'pointer',
                      opacity: currentIndex === 0 ? 0.3 : 1, color: 'white'
                    }}
                  >
                    <ChevronLeft style={{ width: '22px', height: '22px' }} />
                  </button>
                  <button
                    onClick={() => setCurrentIndex(i => Math.min(photos.length - 1, i + 1))}
                    disabled={currentIndex === photos.length - 1}
                    style={{
                      position: 'absolute', right: '12px',
                      background: 'rgba(0,0,0,0.5)', border: 'none', borderRadius: '50%',
                      width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: currentIndex === photos.length - 1 ? 'not-allowed' : 'pointer',
                      opacity: currentIndex === photos.length - 1 ? 0.3 : 1, color: 'white'
                    }}
                  >
                    <ChevronRight style={{ width: '22px', height: '22px' }} />
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Thumbnail strip */}
        {photos.length > 1 && (
          <div style={{
            display: 'flex', gap: '8px', padding: '12px 16px',
            overflowX: 'auto', background: 'rgba(0,0,0,0.3)'
          }}>
            {photos.map((url, i) => (
              <div
                key={i}
                onClick={() => setCurrentIndex(i)}
                style={{
                  flexShrink: 0, width: '60px', height: '45px',
                  borderRadius: '8px', overflow: 'hidden', cursor: 'pointer',
                  border: i === currentIndex ? '2px solid #6366f1' : '2px solid transparent',
                  opacity: i === currentIndex ? 1 : 0.6,
                  transition: 'all 0.2s'
                }}
              >
                <img
                  src={`http://${BACKEND_HOST}:8001${url}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            ))}
          </div>
        )}

        {/* Buttons */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Download current */}
          {photos.length > 0 && !loading && !error && (
            <button
              onClick={() => downloadFile(photos[currentIndex], `photo_${currentIndex + 1}.jpg`)}
              style={{
                width: '100%', padding: '16px',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                border: 'none', borderRadius: '16px',
                color: 'white', fontSize: '16px', fontWeight: '700',
                cursor: 'pointer', display: 'flex', alignItems: 'center',
                justifyContent: 'center', gap: '8px',
                boxShadow: '0 8px 24px rgba(99,102,241,0.4)',
                transition: 'transform 0.15s, box-shadow 0.15s'
              }}
              onMouseDown={e => e.currentTarget.style.transform = 'scale(0.97)'}
              onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              <DownloadIcon style={{ width: '20px', height: '20px' }} />
              이 사진 다운로드
            </button>
          )}

          {/* Download all */}
          {photos.length > 1 && !loading && !error && (
            <button
              onClick={downloadAll}
              style={{
                width: '100%', padding: '16px',
                background: 'linear-gradient(135deg, #ec4899, #f43f5e)',
                border: 'none', borderRadius: '16px',
                color: 'white', fontSize: '16px', fontWeight: '700',
                cursor: 'pointer', display: 'flex', alignItems: 'center',
                justifyContent: 'center', gap: '8px',
                boxShadow: '0 8px 24px rgba(236,72,153,0.4)',
                transition: 'transform 0.15s'
              }}
              onMouseDown={e => e.currentTarget.style.transform = 'scale(0.97)'}
              onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              <DownloadIcon style={{ width: '20px', height: '20px' }} />
              전체 사진 다운로드 ({photos.length}장)
            </button>
          )}
        </div>
      </div>

      {/* Session info */}
      {session && (
        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.2)', marginTop: '20px', fontFamily: 'monospace' }}>
          Session #{session.session_id} · {session.mode}
        </p>
      )}
    </div>
  );
}

export default Download;
