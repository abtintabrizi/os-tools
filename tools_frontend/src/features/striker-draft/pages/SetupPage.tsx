import { Awakening, AWAKENING_CONFLICTS, AwakeningMode, GameMap } from "@os-tools/shared";
import { useEffect, useState } from "react";

import { DraftSetupNavigation } from "../../common/components/DraftSetupNavigation";
import Spinner from "../../common/components/Spinner";
import { TeamNameFields } from "../../common/components/TeamNameFields";
import { useToast } from "../../common/components/Toast";
import { DEFAULT_BANNED_AWAKENINGS } from "../../common/constants/constants";
import AwakeningPicker from "../components/AwakeningPicker";
import { StartingAwakeningPool } from "../components/StartingAwakeningPool";
import { useStrikerDraftContext } from "../context/StrikerDraftContext";

const ALL_AWAKENING_NAMES = new Set<string>(Object.values(Awakening));

function getInitialParams() {
  return new URLSearchParams(window.location.search);
}

export default function SetupPage() {
  const { toast } = useToast();
  const { handleLaunch } = useStrikerDraftContext();
  const [blueName, setBlueName] = useState(() => {
    return getInitialParams().get("blue") ?? "";
  });
  const [redName, setRedName] = useState(() => {
    return getInitialParams().get("red") ?? "";
  });
  const [loading, setLoading] = useState(false);
  const [map, setMap] = useState<GameMap | "">(() => {
    const urlMap = getInitialParams().get("map") ?? "";

    return Object.values(GameMap).find((name) => name === urlMap) ?? "";
  });
  const [awakening, setAwakening] = useState(() => {
    const urlMode = getInitialParams().get("awakeningMode");

    return urlMode === AwakeningMode.Custom ? AwakeningMode.Custom : AwakeningMode.Random;
  });
  const [customAwakenings, setCustomAwakenings] = useState<{ first: Awakening | ""; second: Awakening | "" }>(() => {
    const params = getInitialParams();
    const first = params.get("awk1") ?? "";
    const second = params.get("awk2") ?? "";

    return {
      first: Object.values(Awakening).find((name) => name === first) ?? "",
      second: Object.values(Awakening).find((name) => name === second) ?? "",
    };
  });
  const [bannedAwakenings, setBannedAwakenings] = useState<Awakening[]>(() => {
    try {
      const params = getInitialParams();
      const urlBanned = params.get("banned");
      if (urlBanned) {
        const parsed = JSON.parse(urlBanned) as Awakening[];
        if (Array.isArray(parsed) && parsed.every((a) => ALL_AWAKENING_NAMES.has(a))) {
          localStorage.setItem("bannedAwakenings", JSON.stringify(parsed));

          return parsed;
        }
      }
    } catch {
      // ignore parse errors
    }
    try {
      const stored = localStorage.getItem("bannedAwakenings");
      if (stored) {
        return JSON.parse(stored) as Awakening[];
      }
    } catch {
      // ignore parse errors, fall back to default
    }

    return DEFAULT_BANNED_AWAKENINGS;
  });

  useEffect(() => {
    const params = getInitialParams();
    if (
      params.has("blue") ||
      params.has("red") ||
      params.has("map") ||
      params.has("awakeningMode") ||
      params.has("awk1") ||
      params.has("awk2") ||
      params.has("banned")
    ) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  function handleCopyConfigLink() {
    const paramObj: Record<string, string> = {};
    if (blueName.trim()) {
      paramObj.blue = blueName.trim();
    }
    if (redName.trim()) {
      paramObj.red = redName.trim();
    }
    if (map) {
      paramObj.map = map;
    }
    paramObj.awakeningMode = awakening;
    if (awakening === AwakeningMode.Custom) {
      if (customAwakenings.first) {
        paramObj.awk1 = customAwakenings.first;
      }
      if (customAwakenings.second) {
        paramObj.awk2 = customAwakenings.second;
      }
    } else {
      paramObj.banned = JSON.stringify(bannedAwakenings);
    }
    const params = new URLSearchParams(paramObj);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    navigator.clipboard.writeText(url);
    toast({
      message: "Config link copied!",
      variant: "success",
      position: "top-center",
    });
  }

  const handleAwakeningChange = (key: "first" | "second", value: Awakening) => {
    setCustomAwakenings((prev) => ({ ...prev, [key]: value }));
  };

  const handleBannedAwakeningToggle = (a: Awakening) => {
    setBannedAwakenings((prev) => {
      const next = prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a];
      localStorage.setItem("bannedAwakenings", JSON.stringify(next));

      return next;
    });
  };

  const resetBannedAwakenings = () => {
    setBannedAwakenings(() => {
      localStorage.setItem("bannedAwakenings", JSON.stringify(DEFAULT_BANNED_AWAKENINGS));

      return DEFAULT_BANNED_AWAKENINGS;
    });
  };

  async function handleSubmit() {
    if (!map || (awakening === AwakeningMode.Custom && (!customAwakenings.first || !customAwakenings.second))) {
      return;
    }

    setLoading(true);
    try {
      await handleLaunch({
        blueName,
        redName,
        map,
        awakeningMode: awakening,
        customAwakenings:
          awakening === AwakeningMode.Custom
            ? [customAwakenings.first, customAwakenings.second].filter((value): value is Awakening => value !== "")
            : [],
        bannedStarts: awakening === AwakeningMode.Random ? bannedAwakenings : [],
      });
    } catch (e) {
      toast({
        message: e instanceof Error ? e.message : "An unexpected error occurred",
        variant: "error",
        position: "top-center",
      });
    } finally {
      setLoading(false);
    }
  }

  const isDisabled =
    loading || !map || (awakening === AwakeningMode.Custom && (!customAwakenings.first || !customAwakenings.second));

  return (
    <div className="h-screen flex justify-center items-center">
      <div className="grid grid-cols-3 gap-5 p-5">
        {/* Banned awakenings area */}
        {awakening === AwakeningMode.Random && (
          <StartingAwakeningPool
            bannedAwakenings={bannedAwakenings}
            onToggle={handleBannedAwakeningToggle}
            onReset={resetBannedAwakenings}
          />
        )}

        {/* Center area */}
        <div className="w-full max-w-160 flex flex-col justify-center gap-3 col-start-2">
          <DraftSetupNavigation onCopyConfig={handleCopyConfigLink} />
          <h1 className="text-6xl font-extrabold leading-none tracking-tight">
            Striker <span className="text-tools-gold">Draft</span>
          </h1>

          <TeamNameFields blueName={blueName} redName={redName} setBlueName={setBlueName} setRedName={setRedName} />

          <div className="flex flex-col gap-6 bg-tools-carbon border border-white/7 rounded-2xl p-6">
            <div className="flex flex-col gap-4">
              <div className="text-sm font-mono tracking-widest uppercase">Map</div>
              <select
                value={map}
                onChange={(e) => setMap(e.target.value as GameMap | "")}
                className="border border-white/7 bg-tools-graphite p-3 font-bold rounded-lg cursor-pointer transition-colors duration-200 focus:border-white/15"
              >
                <option value="">Select a map</option>
                {Object.values(GameMap)
                  .sort((a, b) => {
                    return a.localeCompare(b);
                  })
                  .map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-col gap-4">
              <div className="text-sm font-mono tracking-widest uppercase">Awakenings</div>
              <div className="flex flex-row gap-3 w-full">
                <button
                  className={`w-full border rounded-lg p-2 font-mono font-semibold transition-colors duration-200 uppercase ${
                    awakening === AwakeningMode.Random
                      ? "border-tools-gold/40 bg-tools-gold/6"
                      : "bg-tools-graphite border-white/7"
                  }`}
                  onClick={() => setAwakening(AwakeningMode.Random)}
                >
                  Random
                </button>
                <button
                  className={`w-full border rounded-lg p-2 font-mono font-semibold transition-colors duration-200 uppercase ${
                    awakening === AwakeningMode.Custom
                      ? "border-tools-gold/40 bg-tools-gold/6"
                      : "bg-tools-graphite border-white/7"
                  }`}
                  onClick={() => setAwakening(AwakeningMode.Custom)}
                >
                  Custom
                </button>
              </div>
              {awakening === AwakeningMode.Custom && (
                <div className="flex gap-3">
                  <AwakeningPicker
                    value={customAwakenings.first}
                    onChange={(v) => handleAwakeningChange("first", v)}
                    exclude={
                      customAwakenings.second
                        ? [customAwakenings.second, ...(AWAKENING_CONFLICTS[customAwakenings.second] ?? [])]
                        : []
                    }
                  />
                  <AwakeningPicker
                    value={customAwakenings.second}
                    onChange={(v) => handleAwakeningChange("second", v)}
                    exclude={
                      customAwakenings.first
                        ? [customAwakenings.first, ...(AWAKENING_CONFLICTS[customAwakenings.first] ?? [])]
                        : []
                    }
                  />
                </div>
              )}
            </div>
          </div>

          <button
            className="flex justify-center items-center w-full h-14 bg-tools-gold text-black rounded-2xl font-head text-xl font-bold disabled:cursor-default! disabled:opacity-50 transition-opacity duration-300"
            disabled={isDisabled}
            onClick={handleSubmit}
          >
            {loading ? <Spinner size="lg" primary="white" secondary="black" /> : "Create Striker Draft Room →"}
          </button>
        </div>
      </div>
    </div>
  );
}
