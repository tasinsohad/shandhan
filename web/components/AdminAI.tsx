"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { AI_PRESETS } from "../lib/ai";
import { SpinnerIcon } from "./icons";

type Row = { id: string; label: string; base_url: string; model: string; is_active: boolean; key_masked: string };

async function token(): Promise<string> {
  if (!supabase) return "";
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? "";
}

export function AdminAI() {
  const [rows, setRows] = useState<Row[]>([]);
  const [preset, setPreset] = useState("openai");
  const [label, setLabel] = useState("OpenAI");
  const [baseUrl, setBaseUrl] = useState(AI_PRESETS[0].base_url);
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/ai/providers", { headers: { Authorization: `Bearer ${await token()}` } });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setRows(j.providers ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const onPreset = (k: string) => {
    setPreset(k);
    const p = AI_PRESETS.find((x) => x.key === k);
    if (p) { setBaseUrl(p.base_url); if (p.key !== "custom") setLabel(p.label); }
    setModels([]); setModel("");
  };

  const loadModels = async () => {
    setLoadingModels(true); setMsg(null); setModels([]); setModel("");
    const r = await fetch("/api/admin/ai/models", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
      body: JSON.stringify({ base_url: baseUrl, api_key: apiKey })
    });
    const j = await r.json().catch(() => ({}));
    setLoadingModels(false);
    if (!r.ok) { setMsg(j.error || "Failed to load models"); return; }
    const list: string[] = j.models ?? [];
    setModels(list);
    if (list.length) setModel(list[0]);
    else setMsg("No models returned for this key.");
  };

  const save = async () => {
    setSaving(true); setMsg(null);
    const r = await fetch("/api/admin/ai/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await token()}` },
      body: JSON.stringify({ label, base_url: baseUrl, api_key: apiKey, model })
    });
    const j = await r.json().catch(() => ({}));
    setSaving(false);
    if (!r.ok) { setMsg(j.error || "Failed to save"); return; }
    setApiKey(""); setModels([]); setModel(""); setMsg("Saved and set as active.");
    load();
  };

  const activate = async (id: string) => {
    await fetch(`/api/admin/ai/providers/${id}`, { method: "PATCH", headers: { Authorization: `Bearer ${await token()}` } });
    load();
  };
  const del = async (id: string) => {
    await fetch(`/api/admin/ai/providers/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${await token()}` } });
    load();
  };

  const input = "focus-ring w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-brand";

  return (
    <div className="mt-4 rounded-[14px] border border-line bg-surface p-4">
      <div className="text-[13px] font-bold text-ink">AI providers</div>
      <div className="mt-0.5 text-[12.5px] text-muted">
        Connect any OpenAI-compatible provider. Enter a key, load its models, pick one, and save. The active provider powers AI features (e.g. CV assist).
      </div>

      {/* Configured providers */}
      {rows.length > 0 && (
        <div className="mt-3 divide-y divide-line rounded-lg border border-line">
          {rows.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-[12.5px]">
              <span className="font-semibold text-ink">{p.label}</span>
              {p.is_active
                ? <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10.5px] font-bold text-success">ACTIVE</span>
                : <button onClick={() => activate(p.id)} className="focus-ring rounded border border-line px-2 py-0.5 text-[11px] font-semibold text-ink hover:bg-surface-2">Set active</button>}
              <span className="text-faint">{p.model}</span>
              <span className="text-faint">key {p.key_masked}</span>
              <button onClick={() => del(p.id)} className="focus-ring ml-auto rounded px-2 py-0.5 text-[11px] font-semibold text-danger hover:bg-danger/10">Delete</button>
            </div>
          ))}
        </div>
      )}

      {/* Add new */}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-muted">Provider</span>
          <select value={preset} onChange={(e) => onPreset(e.target.value)} className={`${input} mt-1`}>
            {AI_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-muted">Label</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={`${input} mt-1`} placeholder="My provider" />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-[11px] font-semibold text-muted">Base URL</span>
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className={`${input} mt-1 font-mono text-[12px]`} placeholder="https://api.example.com/v1" />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-[11px] font-semibold text-muted">API key</span>
          <div className="mt-1 flex gap-2">
            <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" className={`${input} flex-1`} placeholder="sk-… / paste key" />
            <button onClick={loadModels} disabled={loadingModels || !apiKey || !baseUrl}
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-[12.5px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-50">
              {loadingModels && <SpinnerIcon size={13} className="animate-spin" />} Load models
            </button>
          </div>
        </label>
        {models.length > 0 && (
          <label className="block sm:col-span-2">
            <span className="text-[11px] font-semibold text-muted">Model ({models.length} available)</span>
            <select value={model} onChange={(e) => setModel(e.target.value)} className={`${input} mt-1`}>
              {models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button onClick={save} disabled={saving || !model || !apiKey}
          className="focus-ring inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:opacity-85 disabled:opacity-50">
          {saving && <SpinnerIcon size={14} className="animate-spin" />} Save &amp; activate
        </button>
        {msg && <span className="text-[12.5px] text-muted">{msg}</span>}
      </div>
    </div>
  );
}
