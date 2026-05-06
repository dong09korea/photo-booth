import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Camera, Settings, Plus, Monitor, Link as LinkIcon, Link2Off, Trash2 } from 'lucide-react';

const API_URL = 'http://localhost:8001/api';

function Admin() {
  const [booths, setBooths] = useState([]);
  const [newBoothName, setNewBoothName] = useState('');
  const [selectedBooth, setSelectedBooth] = useState(null);
  const [devices, setDevices] = useState([]);

  useEffect(() => {
    fetchBooths();
  }, []);

  const fetchBooths = async () => {
    try {
      const res = await axios.get(`${API_URL}/booths`);
      setBooths(res.data);
      if (res.data.length > 0 && !selectedBooth) {
        selectBooth(res.data[0].id);
      }
    } catch (error) {
      console.error('Error fetching booths', error);
    }
  };

  const selectBooth = async (boothId) => {
    setSelectedBooth(boothId);
    fetchDevices(boothId);
  };

  const fetchDevices = async (boothId) => {
    try {
      const res = await axios.get(`${API_URL}/booths/${boothId}/devices`);
      setDevices(res.data);
    } catch (error) {
      console.error('Error fetching devices', error);
    }
  };

  const createBooth = async () => {
    if (!newBoothName) return;
    try {
      await axios.post(`${API_URL}/booths`, { name: newBoothName });
      setNewBoothName('');
      fetchBooths();
    } catch (error) {
      console.error('Error creating booth', error);
    }
  };

  const deleteBooth = async (boothId, e) => {
    e.stopPropagation();
    if (!window.confirm('정말 이 부스를 삭제하시겠습니까? 관련 기기 목록도 함께 지워집니다.')) return;
    try {
      await axios.delete(`${API_URL}/booths/${boothId}`);
      setBooths(booths.filter(b => b.id !== boothId));
      if (selectedBooth === boothId) {
        setSelectedBooth(null);
        setDevices([]);
      }
    } catch (error) {
      console.error('Error deleting booth', error);
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center mb-8 gap-3">
        <Settings className="w-8 h-8 text-indigo-400" />
        <h1 className="text-3xl font-bold">포토부스 관리자</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Booth List */}
        <div className="glass rounded-xl p-6 h-fit">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Camera className="w-5 h-5 text-indigo-400" /> 부스 목록
          </h2>
          
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              value={newBoothName}
              onChange={e => setNewBoothName(e.target.value)}
              placeholder="새 부스 이름" 
              className="bg-slate-800 border border-slate-700 rounded px-3 py-2 flex-1 focus:outline-none focus:border-indigo-500"
            />
            <button 
              onClick={createBooth}
              className="bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-2">
            {booths.map(booth => (
              <div 
                key={booth.id}
                onClick={() => selectBooth(booth.id)}
                className={`p-3 rounded cursor-pointer transition-colors border flex justify-between items-center group ${selectedBooth === booth.id ? 'bg-indigo-600/20 border-indigo-500' : 'bg-slate-800/50 border-slate-700 hover:bg-slate-800'}`}
              >
                <div>
                  <div className="font-medium">{booth.name}</div>
                  <div className="text-xs text-slate-400">ID: {booth.id}</div>
                </div>
                <button 
                  onClick={(e) => deleteBooth(booth.id, e)}
                  className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                  title="부스 삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {booths.length === 0 && <div className="text-slate-500 text-center py-4">등록된 부스가 없습니다.</div>}
          </div>
        </div>

        {/* Device List for selected booth */}
        <div className="md:col-span-2 glass rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Monitor className="w-5 h-5 text-indigo-400" /> 
            기기 상태 ({booths.find(b => b.id === selectedBooth)?.name || '선택 안됨'})
          </h2>

          {!selectedBooth ? (
            <div className="text-slate-500 text-center py-10">부스를 선택해주세요.</div>
          ) : (
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <div>
                  <div className="font-semibold text-lg">메인 패드 접속</div>
                  <div className="text-sm text-slate-400">손님용 메인 화면으로 이동합니다.</div>
                </div>
                <a 
                  href={`/booth/${selectedBooth}/main`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded font-medium transition-colors"
                >
                  메인 화면 열기
                </a>
              </div>

              <div className="flex justify-between items-center bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                <div>
                  <div className="font-semibold text-lg">새 카메라 패드 추가</div>
                  <div className="text-sm text-slate-400">카메라용 태블릿에서 이 링크로 접속하세요.</div>
                </div>
                <a 
                  href={`/booth/${selectedBooth}/camera`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="bg-pink-600 hover:bg-pink-500 px-4 py-2 rounded font-medium transition-colors"
                >
                  카메라 화면 열기
                </a>
              </div>

              <div className="mt-8">
                <h3 className="text-lg font-medium mb-3">연결된 기기 목록</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {devices.map(device => (
                    <div key={device.id} className="bg-slate-800 rounded-lg p-4 border border-slate-700 flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <div className="font-semibold text-lg">{device.device_name}</div>
                        <div className="flex items-center gap-1">
                          {device.connection_status === 'connected' ? (
                            <span className="flex items-center gap-1 text-emerald-400 text-xs bg-emerald-400/10 px-2 py-1 rounded-full">
                              <LinkIcon className="w-3 h-3" /> 온라인
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-slate-400 text-xs bg-slate-800 px-2 py-1 rounded-full">
                              <Link2Off className="w-3 h-3" /> 오프라인
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                        <div>
                          <span className="text-slate-400">역할:</span> 
                          <span className="ml-1 capitalize">{device.device_role}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">각도:</span> 
                          <span className="ml-1 capitalize">{device.angle_name || 'N/A'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">순서:</span> 
                          <span className="ml-1">{device.angle_order}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {devices.length === 0 && (
                    <div className="col-span-2 text-center py-6 text-slate-500 bg-slate-800/30 rounded border border-slate-800 border-dashed">
                      등록된 기기가 없습니다. 카메라 패드 화면에 접속하여 기기를 등록해주세요.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Admin;
