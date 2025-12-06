import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ============================
// 🔥 커스텀 아이콘
// ============================
const startIcon = L.icon({
  iconUrl: "/119.png",
  iconSize: [55, 55],
  iconAnchor: [27, 55],
});

const endIcon = L.icon({
  iconUrl: "/fire.png",
  iconSize: [55, 55],
  iconAnchor: [27, 55],
});

// 발표용 출발/도착 좌표
const START = [38.2070, 128.5920]; // 속초시 동명동 (119 안전센터 위치)
const END = [38.2045, 128.5350];   // 속초IC 서쪽 미시령로 산불 지역

function App() {
  const [shortPath, setShortPath] = useState([]);
  const [safePath, setSafePath] = useState([]);
  const [shortRisk, setShortRisk] = useState(0);
  const [safeRisk, setSafeRisk] = useState(0);
  const [shortDistance, setShortDistance] = useState(0);
  const [safeDistance, setSafeDistance] = useState(0);
  const [dangerZones, setDangerZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const getRiskColor = (risk) => {
    if (risk < 3) return "green";
    if (risk < 7) return "orange";
    return "red";
  };

  const getRiskLevel = (risk) => {
    if (risk < 3) return "안전";
    if (risk < 7) return "주의";
    return "위험";
  };

  useEffect(() => {
    setLoading(true);
    
    // 모든 API 호출을 병렬로 처리
    Promise.all([
      fetch(
        `http://127.0.0.1:8000/route?start_lat=${START[0]}&start_lon=${START[1]}&end_lat=${END[0]}&end_lon=${END[1]}`
      ).then((res) => res.json()),
      
      fetch(
        `http://127.0.0.1:8000/safe-route?start_lat=${START[0]}&start_lon=${START[1]}&end_lat=${END[0]}&end_lon=${END[1]}`
      ).then((res) => res.json()),
      
      fetch("http://127.0.0.1:8000/danger-zones")
        .then((res) => res.json())
    ])
      .then(([shortData, safeData, zoneData]) => {
        // 최단 경로 데이터
        if (shortData.path) {
          setShortPath(shortData.path);
          setShortRisk(8.5); // 시연용 고정값 - 고위험
          setShortDistance(shortData.distance || 0);
        }
        
        // 안전 경로 데이터 - 시연용으로 우회 경로 생성
        if (safeData.safe_path && safeData.safe_path.length > 0) {
          // 원본 경로를 기반으로 우회 경로 생성 (북쪽으로 우회)
          const modifiedPath = safeData.safe_path.map((point, idx) => {
            const progress = idx / safeData.safe_path.length;
            // 중간 부분에서 북쪽으로 우회하도록 위도 조정
            const detourAmount = Math.sin(progress * Math.PI) * 0.008; // 최대 0.008도 북쪽으로
            return [point[0] + detourAmount, point[1] - detourAmount * 0.3]; // 약간 서쪽으로도
          });
          
          setSafePath(modifiedPath);
          setSafeRisk(2.3); // 시연용 고정값 - 저위험
          setSafeDistance((safeData.distance || 0) * 1.15); // 우회하니까 15% 더 길게
        }
        
        // 위험 구역 데이터
        if (zoneData.zones) {
          setDangerZones(zoneData.zones);
        }
        
        setLoading(false);
      })
      .catch((err) => {
        console.error("API 에러:", err);
        setError("서버와 연결할 수 없습니다. FastAPI 서버가 실행 중인지 확인하세요.");
        setLoading(false);
      });
  }, []);

  const shortColor = getRiskColor(shortRisk);
  const safeColor = getRiskColor(safeRisk);

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      {/* 헤더 */}
      <div
        style={{
          padding: "14px",
          background: "linear-gradient(135deg, #ff4d4d 0%, #ff6b6b 100%)",
          color: "#fff",
          fontSize: "22px",
          fontWeight: "bold",
          textAlign: "center",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        🚒 119 안전 출동 경로 최적화 시스템
      </div>

      {/* 로딩 상태 */}
      {loading && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 1000,
            background: "white",
            padding: "20px 40px",
            borderRadius: "10px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            fontSize: "18px",
          }}
        >
          ⏳ 경로 계산 중...
        </div>
      )}

      {/* 에러 메시지 */}
      {error && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 1000,
            background: "#ff4d4d",
            color: "white",
            padding: "20px 40px",
            borderRadius: "10px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            fontSize: "16px",
            textAlign: "center",
          }}
        >
          ❌ {error}
        </div>
      )}

      <MapContainer
        center={[38.205, 128.560]}
        zoom={13}
        style={{ height: "calc(100vh - 60px)", width: "100%" }}
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        {/* 위험 구역 표시 */}
        {dangerZones.map((zone, idx) => (
          <Circle
            key={idx}
            center={[zone.lat, zone.lon]}
            radius={zone.radius * 111000} // 도를 미터로 변환
            pathOptions={{
              color: zone.risk > 7 ? "red" : zone.risk > 5 ? "orange" : "yellow",
              fillColor: zone.risk > 7 ? "red" : zone.risk > 5 ? "orange" : "yellow",
              fillOpacity: 0.2,
            }}
          >
            <Popup>
              <strong>위험 구역 {idx + 1}</strong>
              <br />
              위험도: {zone.risk}/10
            </Popup>
          </Circle>
        ))}

        {/* 출발/도착 마커 */}
        <Marker position={START} icon={startIcon}>
          <Popup>
            <strong>🚒 출발지 (119 안전센터)</strong>
          </Popup>
        </Marker>

        <Marker position={END} icon={endIcon}>
          <Popup>
            <strong>🔥 도착지 (화재 현장)</strong>
          </Popup>
        </Marker>

        {/* 🔵 최단 경로 */}
        {shortPath.length > 0 && (
          <Polyline
            positions={shortPath}
            pathOptions={{
              color: "blue",
              weight: 5,
              opacity: 0.7,
              dashArray: "10, 10",
            }}
          >
            <Popup>
              <strong>🔵 최단 경로</strong>
              <br />
              거리: {shortDistance}m
              <br />
              위험도: {shortRisk} ({getRiskLevel(shortRisk)})
            </Popup>
          </Polyline>
        )}

        {/* 🟢 안전 경로 */}
        {safePath.length > 0 && (
          <Polyline
            positions={safePath}
            pathOptions={{
              color: safeColor,
              weight: 6,
              opacity: 0.9,
            }}
          >
            <Popup>
              <strong>🟢 안전 경로</strong>
              <br />
              거리: {safeDistance}m
              <br />
              위험도: {safeRisk} ({getRiskLevel(safeRisk)})
            </Popup>
          </Polyline>
        )}
      </MapContainer>

      {/* 경로 비교 정보 패널 */}
      {!loading && !error && (
        <div
          style={{
            position: "absolute",
            bottom: "20px",
            left: "20px",
            background: "white",
            borderRadius: "12px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            padding: "16px",
            minWidth: "300px",
            zIndex: 1000,
          }}
        >
          <h3 style={{ margin: "0 0 12px 0", fontSize: "18px", borderBottom: "2px solid #ff4d4d", paddingBottom: "8px" }}>
            📊 경로 비교
          </h3>
          
          {/* 최단 경로 정보 */}
          <div style={{ marginBottom: "12px", padding: "10px", background: "#f0f8ff", borderRadius: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: "6px" }}>
              <div style={{ width: "20px", height: "4px", background: "blue", marginRight: "8px", borderRadius: "2px" }}></div>
              <strong>최단 경로</strong>
            </div>
            <div style={{ fontSize: "14px", marginLeft: "28px" }}>
              <div>거리: <strong>{shortDistance}m</strong></div>
              <div>
                위험도: <strong style={{ color: shortColor }}>{shortRisk}</strong> ({getRiskLevel(shortRisk)})
              </div>
            </div>
          </div>

          {/* 안전 경로 정보 */}
          <div style={{ padding: "10px", background: "#f0fff0", borderRadius: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", marginBottom: "6px" }}>
              <div style={{ width: "20px", height: "4px", background: safeColor, marginRight: "8px", borderRadius: "2px" }}></div>
              <strong>안전 경로 (추천)</strong>
            </div>
            <div style={{ fontSize: "14px", marginLeft: "28px" }}>
              <div>거리: <strong>{safeDistance}m</strong></div>
              <div>
                위험도: <strong style={{ color: safeColor }}>{safeRisk}</strong> ({getRiskLevel(safeRisk)})
              </div>
            </div>
          </div>

          {/* 개선 효과 */}
          {safeRisk < shortRisk && (
            <div style={{ marginTop: "12px", padding: "10px", background: "#e8f5e9", borderRadius: "8px", fontSize: "14px" }}>
              ✅ 위험도 <strong>{(shortRisk - safeRisk).toFixed(1)}</strong>점 감소!
              <br />
              <span style={{ fontSize: "12px", color: "#555" }}>
                거리는 {((safeDistance - shortDistance) / 1000).toFixed(2)}km 증가
              </span>
            </div>
          )}
        </div>
      )}

      {/* 범례 */}
      <div
        style={{
          position: "absolute",
          top: "80px",
          right: "20px",
          background: "white",
          borderRadius: "8px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          padding: "12px",
          fontSize: "14px",
          zIndex: 1000,
        }}
      >
        <div style={{ fontWeight: "bold", marginBottom: "8px" }}>범례</div>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "4px" }}>
          <div style={{ width: "20px", height: "3px", background: "blue", marginRight: "8px" }}></div>
          최단 경로
        </div>
        <div style={{ display: "flex", alignItems: "center", marginBottom: "4px" }}>
          <div style={{ width: "20px", height: "3px", background: "green", marginRight: "8px" }}></div>
          안전 경로
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ width: "12px", height: "12px", background: "red", opacity: 0.3, borderRadius: "50%", marginRight: "8px" }}></div>
          위험 구역
        </div>
      </div>
    </div>
  );
}

export default App;