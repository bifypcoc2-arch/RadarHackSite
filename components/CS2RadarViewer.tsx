"use client";

import { useEffect, useState, useMemo, useRef } from "react";
// @ts-ignore
import PlayerCard from "./radar/playercard";
// @ts-ignore
import Radar from "./radar/radar";
// @ts-ignore
import { getLatency, Latency } from "./radar/latency";
// @ts-ignore
import MaskedIcon from "./radar/maskedicon";
import { colorSchemePallette } from "../lib/radar/utilities";
import "./radar/App.css";

const CONNECTION_TIMEOUT = 5000;

const DEFAULT_SETTINGS = {
  dotSize: 1,
  bombSize: 0.5,
  showAllNames: false,
  showEnemyNames: true,
  showViewCones: false,
  showOnlyEnemies: false,
  followYourself: false,
  followYourselfRotation: false,
  showDroppedWeapons: true,
  droppedWeaponSize: 0.5,
  droppedWeaponGlow: true,
  droppedWeaponIgnoreNade: false,
  showGrenades: true,
  thrownGrenadeSize: 0.5,
  thrownGrenadeColor: "#FF0000",
  whichPlayerAreYou: "0",
  mapBrightness: 100,
  increaseContrast: false,
  colorScheme: "default",
  language: "English",
  settings_version: "1.1"
};

let tempPlayer_: any = null;
let languageData: any = {
  choosing_yourself: {
    main: "Select Yourself",
    explanation: "This is used for some features.",
    warning: "Please choose <b>YOURSELF</b>!"
  },
  settings: { button: "Settings" },
  bomb_timer: { lethal: "LETHAL" },
  radar_messages: {
    websocket_connection_failed: ["WebSocket connection to '", "' failed. Please check the connection."],
    unsupported_map: "Current map is unsupported.",
    connected: "Connected! Waiting for data..."
  }
};

const loadSettings = () => {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  const savedSettings = localStorage.getItem("radarSettings");
  let parsedSettings = savedSettings ? JSON.parse(savedSettings) : null;
  return (parsedSettings && parsedSettings.settings_version === DEFAULT_SETTINGS.settings_version)
    ? parsedSettings
    : DEFAULT_SETTINGS;
};

const LanguageSelectionModal = ({ languages, onSelect }: any) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-md flex justify-center items-center z-[100]">
      <div className="bg-gray-800 p-8 rounded-lg shadow-2xl w-96 max-w-[90vw] border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Select Language</h2>
        <ul className="max-h-60 overflow-y-auto pr-2 space-y-2">
          {languages.map((lang: string) => (
            <li
              key={lang}
              onClick={() => onSelect(lang)}
              className="p-3 bg-gray-700 hover:bg-radar-blue text-white rounded-md cursor-pointer transition-all duration-200 flex justify-between items-center"
            >
              <span className="font-medium truncate">{lang}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

const PlayerSelectionModal = ({ players, onSelect, localTeam, translation }: any) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-md flex justify-center items-center z-[100]">
      <div className="bg-gray-800 p-8 rounded-lg shadow-2xl w-96 max-w-[90vw] border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">{translation.choosing_yourself.main}</h2>
        <p className="text-sm text-gray-400 mb-6">
          {translation.choosing_yourself.explanation}
          <br />
          <span dangerouslySetInnerHTML={{ __html: translation.choosing_yourself.warning }} />
        </p>
        <ul className="max-h-60 overflow-y-auto pr-2 space-y-2">
          {players
            .filter((player: any) => player.m_steam_id !== "0")
            .filter((player: any) => player.m_team === localTeam)
            .map((player: any) => (
              <li
                key={player.m_steam_id}
                onClick={() => onSelect(player.m_steam_id)}
                className="p-3 bg-gray-700 hover:bg-radar-blue text-white rounded-md cursor-pointer transition-all duration-200 flex justify-between items-center"
              >
                <span className="font-medium truncate">{player.m_name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full">{player.m_steam_id}</span>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );
};

export default function CS2RadarViewer() {
  const [gameState, setGameState] = useState<{
    averageLatency: number;
    playerArray: any[];
    grenadeData: any[];
    droppedWeaponsData: any[];
    mapData: any;
    localTeam: any;
    bombData: any;
  }>({
    averageLatency: 0,
    playerArray: [],
    grenadeData: [],
    droppedWeaponsData: [],
    mapData: undefined,
    localTeam: undefined,
    bombData: undefined
  });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [translation, updateTranslation] = useState(languageData);
  const [showPlayerPrompt, setShowPlayerPrompt] = useState(false);
  const [showLangPrompt, setShowLangPrompt] = useState(false);
  const [radarScale, setRadarScale] = useState(1);

  const mapDataCache = useRef<any>({});

  const radarZoom = (e: any) => {
    const delta = e.deltaY * -0.001;
    const newScale = radarScale + delta;
    if (newScale > 0.3 && newScale < 4) setRadarScale(newScale);
  };

  const languageOptions = ["English", "Russian"];

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem("radarSettings", JSON.stringify(settings));
    }
  }, [settings]);

  useEffect(() => {
    if (settings.whichPlayerAreYou === "0" && gameState.playerArray.length > 0) {
      setShowLangPrompt(true);
    } else if (settings.whichPlayerAreYou !== "0") {
      setShowLangPrompt(false);
    }
  }, [gameState.playerArray, settings.whichPlayerAreYou]);

  const handlePlayerSelect = (playerIdx: string) => {
    setSettings((prevSettings) => ({
      ...prevSettings,
      whichPlayerAreYou: playerIdx,
    }));
    setShowPlayerPrompt(false);
  };

  const handleLangSelect = (lang: string) => {
    setSettings((prevSettings) => ({
      ...prevSettings,
      language: lang,
    }));
    setShowLangPrompt(false);
    setShowPlayerPrompt(true);
  };

  useEffect(() => {
    let webSocket: WebSocket | null = null;
    let reconnectTimer: any = null;
    let connectionTimeout: any = null;
    let reconnectAttempts = 0;
    const maxReconnectDelay = 5000;

    const connect = async () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        const webSocketURL = `${protocol}//${host}/foresight`;

        if (!webSocketURL) return;

        webSocket = new WebSocket(webSocketURL);
        webSocket.binaryType = 'arraybuffer';

        connectionTimeout = setTimeout(() => {
          if (webSocket && webSocket.readyState !== WebSocket.OPEN) {
            webSocket.close();
          }
        }, CONNECTION_TIMEOUT);

        webSocket.onopen = () => {
          clearTimeout(connectionTimeout);
          reconnectAttempts = 0;
          console.info("Connected to WebSocket");
        };

        webSocket.onclose = () => {
          clearTimeout(connectionTimeout);
          console.error("Disconnected from WebSocket");

          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), maxReconnectDelay);
          reconnectAttempts++;
          reconnectTimer = setTimeout(connect, delay);
        };

        webSocket.onerror = (error) => {
          clearTimeout(connectionTimeout);
          console.error("WebSocket error:", error);
        };

        webSocket.onmessage = async (event) => {
          const latency = getLatency();

          let parsedData;
          try {
            if (typeof event.data === 'string') {
              parsedData = JSON.parse(event.data);
            } else if (event.data instanceof ArrayBuffer) {
              const text = new TextDecoder('utf-8').decode(event.data);
              parsedData = JSON.parse(text);
            } else if (event.data instanceof Blob) {
              const text = await event.data.text();
              parsedData = JSON.parse(text);
            } else {
              console.error('Unknown data type:', event.data);
              return;
            }
          } catch (error) {
            console.error('Parse error:', error);
            return;
          }

          const map = parsedData.m_map;
          let newMapData = gameState.mapData;

          if (map !== "invalid") {
            if (!mapDataCache.current[map]) {
              const response = await fetch(`/data/${map}/data.json`);
              if (response.status === 200) {
                mapDataCache.current[map] = {
                  ...(await response.json()),
                  name: map,
                };
                if (typeof document !== 'undefined') {
                  document.body.style.backgroundImage = `url(/data/${map}/background.png)`;
                }
              } else {
                mapDataCache.current[map] = { name: "unsupported" };
                if (typeof document !== 'undefined') {
                  document.body.style.backgroundImage = `url(/data/de_mirage/background.png)`;
                }
              }
            }
            newMapData = mapDataCache.current[map];
          } else {
            newMapData = { name: "invalid" };
            if (typeof document !== 'undefined') {
              document.body.style.backgroundImage = `url(/data/de_mirage/background.png)`;
            }
          }

          requestAnimationFrame(() => {
            setGameState({
              averageLatency: latency,
              localTeam: parsedData.m_local_team,
              bombData: parsedData.m_bomb,
              grenadeData: parsedData.m_grenades,
              droppedWeaponsData: parsedData.m_dropped_weapons,
              playerArray: newMapData.name === "unsupported" || newMapData.name === "invalid"
                ? []
                : parsedData.m_players,
              mapData: newMapData
            });
          });
        };
      } catch (error) {
        console.error("Connection error:", error);
      }
    };

    connect();

    return () => {
      clearTimeout(connectionTimeout);
      clearTimeout(reconnectTimer);
      if (webSocket) {
        webSocket.close();
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = "hidden";
    }
  }, []);

  if (gameState.playerArray && gameState.playerArray.length > 0) {
    tempPlayer_ = gameState.playerArray.find((player: any) => player.m_steam_id === settings.whichPlayerAreYou);
  }

  return (
    <div
      className="w-screen h-screen flex flex-col"
      style={{
        background: `radial-gradient(50% 50% at 50% 50%, rgba(20, 40, 55, 0.95) 0%, rgba(7, 20, 30, 0.95) 100%)`,
        backdropFilter: `blur(7.5px)`,
      }}
    >
      {showLangPrompt && (
        <LanguageSelectionModal
          languages={languageOptions}
          onSelect={handleLangSelect}
        />
      )}
      {showPlayerPrompt && gameState.playerArray.length > 0 && (
        <PlayerSelectionModal
          players={gameState.playerArray}
          onSelect={handlePlayerSelect}
          localTeam={gameState.localTeam}
          translation={translation}
        />
      )}

      <div className="w-full h-full flex flex-col justify-center overflow-hidden relative">
        {gameState.bombData && gameState.bombData.m_blow_time > 0 && !gameState.bombData.m_is_defused && (
          <div className="absolute left-1/2 top-2 flex-col items-center gap-1 z-50">
            <div className="flex justify-center items-center gap-1">
              <MaskedIcon
                path="/assets/icons/c4_sml.png"
                height={32}
                color={
                  (gameState.bombData.m_is_defusing &&
                    gameState.bombData.m_blow_time - gameState.bombData.m_defuse_time > 0 &&
                    "#00FF00") ||
                  (gameState.bombData.m_blow_time - gameState.bombData.m_defuse_time < 0 &&
                    "#FF0000") ||
                  `${colorSchemePallette[settings.colorScheme][1]}`
                }
              />
              <span>
                {`${gameState.bombData.m_blow_time.toFixed(1)}s ${
                  (gameState.bombData.m_is_defusing &&
                    `(${gameState.bombData.m_defuse_time.toFixed(1)}s)`) ||
                  ""
                }`}
              </span>
            </div>
            {tempPlayer_ && !tempPlayer_.m_is_dead && (
              <div
                className="flex justify-center"
                style={{
                  color: (() => {
                    const ratio = tempPlayer_.m_bomb_damage / tempPlayer_.m_health;
                    if (ratio >= 1.0) return 'rgb(255, 0, 0)';
                    else if (ratio >= 0.5) {
                      const decimal = (ratio - 0.5) * 2;
                      return `rgb(255, ${Math.floor(255 * (1 - decimal))}, 0)`;
                    } else {
                      const decimal = ratio * 2;
                      return `rgb(${Math.floor(255 * decimal)}, 255, 0)`;
                    }
                  })(),
                  fontWeight: (() => {
                    const ratio = tempPlayer_.m_bomb_damage / tempPlayer_.m_health;
                    return ratio >= 1.0 ? 'bold' : 'normal';
                  })()
                }}
              >
                {`${
                  tempPlayer_.m_bomb_damage < tempPlayer_.m_health
                    ? tempPlayer_.m_bomb_damage < 7
                      ? '0 HP'
                      : `-${tempPlayer_.m_bomb_damage} HP`
                    : `⚠️ ${translation.bomb_timer.lethal} ⚠️`
                }`}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-evenly">
          <Latency
            value={gameState.averageLatency}
            settings={settings}
            setSettings={setSettings}
            translation={translation}
            languages={languageOptions}
          />

          <ul id="terrorist" className="lg:flex hidden flex-col gap-1 m-0 p-0 w-[48vh]">
            {gameState.playerArray &&
              gameState.playerArray.length > 0 &&
              gameState.playerArray
                .filter((player: any) => player.m_team == 2)
                .map((player: any) => (
                  <PlayerCard
                    isOnRightSide={false}
                    key={player.m_idx}
                    playerData={player}
                    settings={settings}
                  />
                ))}
          </ul>

          {gameState.playerArray &&
          gameState.playerArray.length > 0 &&
          gameState.mapData &&
          gameState.mapData.name !== "invalid" &&
          gameState.mapData.name !== "unsupported" &&
          settings.whichPlayerAreYou ? (
            <div className="flex flex-col items-center gap-2">
              <div>
                <Radar
                  playerArray={gameState.playerArray}
                  radarImage={
                    tempPlayer_ &&
                    gameState.mapData.leveling &&
                    tempPlayer_.m_position.z < gameState.mapData.level_change
                      ? `/data/${gameState.mapData.name}/radar_lower.png`
                      : `/data/${gameState.mapData.name}/radar.png`
                  }
                  mapData={gameState.mapData}
                  localTeam={gameState.localTeam}
                  averageLatency={gameState.averageLatency}
                  bombData={gameState.bombData}
                  settings={settings}
                  grenadeData={gameState.grenadeData}
                  droppedWeaponsData={gameState.droppedWeaponsData}
                  tempPlayer={tempPlayer_}
                  radarZoom={radarZoom}
                  radarScale={radarScale}
                />
              </div>
              <input
                type="range"
                min="0.3"
                max="4"
                step="0.1"
                value={radarScale || 1}
                onChange={(e) => {
                  setRadarScale(parseFloat(e.target.value));
                }}
                className="relative w-full h-2 rounded-lg appearance-none cursor-pointer accent-radar-primary"
                style={{
                  background: `linear-gradient(to right, #b1d0e7 ${
                    (((radarScale || 1) - 0.3) / 3.7) * 100
                  }%, rgba(59, 130, 246, 0.2) ${
                    (((radarScale || 1) - 0.3) / 3.7) * 100
                  }%)`,
                }}
              />
            </div>
          ) : gameState.mapData && gameState.mapData.name === "unsupported" ? (
            <div id="radar" className="relative overflow-hidden origin-center">
              <h1 className="radar_message">{translation.radar_messages.unsupported_map}</h1>
            </div>
          ) : (
            <div id="radar" className="relative overflow-hidden origin-center">
              <h1 className="radar_message">{translation.radar_messages.connected}</h1>
            </div>
          )}

          <ul id="counterTerrorist" className="lg:flex hidden flex-col gap-1 m-0 p-0 w-[48vh]">
            {gameState.playerArray &&
              gameState.playerArray.length > 0 &&
              gameState.playerArray
                .filter((player: any) => player.m_team == 3)
                .map((player: any) => (
                  <PlayerCard
                    isOnRightSide={true}
                    key={player.m_idx}
                    playerData={player}
                    settings={settings}
                  />
                ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
