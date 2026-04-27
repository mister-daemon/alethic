/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from './lib/supabase';
import Login from "./pages/Login";
import { Shield, AlertTriangle, Activity, Terminal, Lock, WifiOff, Server, LayoutDashboard, History, MonitorSmartphone, Settings, PanelLeftClose, PanelLeftOpen, Moon, Sun, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster, toast } from 'sonner';

interface TarpitEvent {
  id: number;
  event_type: string;
  hostname: string;
  ip_address: string;
  status: string;
  created_at: string;
}

interface DeviceStats {
  total: number;
  active: number;
  isolated: number;
}

const NAV_TABS = ['Dashboard', 'Alert History', 'Devices', 'Settings'] as const;
type NavTab = (typeof NAV_TABS)[number];
const TAB_ICONS: Record<NavTab, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  'Alert History': History,
  Devices: MonitorSmartphone,
  Settings: Settings,
};

function AleticLogo({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <div className={`relative rounded-xl border border-white/10 bg-[#111827]/90 shadow-[0_12px_30px_rgba(2,6,23,0.35)] ${className}`}>
      <svg viewBox="0 0 64 64" className="h-full w-full p-2" aria-label="ALETIC logo placeholder">
        <defs>
          <linearGradient id="aleticShield" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <path
          d="M32 6l20 8v15c0 13-7.8 24.4-20 29-12.2-4.6-20-16-20-29V14l20-8z"
          fill="none"
          stroke="url(#aleticShield)"
          strokeWidth="3"
        />
        <path d="M20 36h24M24 29h16M28 22h8" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function StatCard({
  icon,
  title,
  value,
  accentClass,
  subtitle,
  children,
  cardClass,
}: {
  icon: ReactNode;
  title: string;
  value: ReactNode;
  accentClass?: string;
  subtitle?: string;
  children?: ReactNode;
  cardClass: string;
}) {
  return (
    <div className={`border p-6 rounded-2xl transition-all duration-300 backdrop-blur-sm hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(2,6,23,0.30)] ${cardClass}`}>
      <div className="flex items-center justify-between mb-4">
        <div>{icon}</div>
        <span className="text-[10px] uppercase tracking-[0.18em] text-[#9CA3AF] font-mono">{title}</span>
      </div>
      <div className={`text-[2.05rem] leading-none font-semibold tracking-tight ${accentClass ?? ''}`}>{value}</div>
      {subtitle && <p className="text-[10px] text-[#9CA3AF] mt-3 uppercase tracking-[0.14em]">{subtitle}</p>}
      {children}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [allEvents, setAllEvents] = useState<TarpitEvent[]>([]);
  const [liveEvents, setLiveEvents] = useState<TarpitEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [lastAlert, setLastAlert] = useState<TarpitEvent | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isClearingAlerts, setIsClearingAlerts] = useState(false);
  const [systemLoad, setSystemLoad] = useState(42);
  const [activeTraps, setActiveTraps] = useState(0);
  const [activeTab, setActiveTab] = useState<NavTab>('Dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [liveNow, setLiveNow] = useState(() => new Date());
  const [deviceStats, setDeviceStats] = useState<DeviceStats>({ total: 0, active: 0, isolated: 0 });
  const [alertSearch, setAlertSearch] = useState('');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'ALL' | 'CONTAINED' | 'PENDING' | 'TRIPPED'>('ALL');
  const [alertTimeFilter, setAlertTimeFilter] = useState<'ALL' | '24H' | '7D'>('ALL');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showCriticalBanner, setShowCriticalBanner] = useState(true);
  const [soundAlerts, setSoundAlerts] = useState(false);
  const [pendingEvents, setPendingEvents] = useState<TarpitEvent[]>([]);
  const [liveLogCutoffMs, setLiveLogCutoffMs] = useState<number | null>(null);

  const theme = isDarkMode
    ? {
        page: 'bg-[#0B1220] text-[#E5E7EB]',
        header: 'bg-[#0B1220]/85 border-white/10',
        surface: 'bg-[#111827]/88 border-white/10',
        surfaceMuted: 'bg-[#111827]/95 border-white/10',
        textMuted: 'text-[#9CA3AF]',
        footerText: 'text-[#9CA3AF]',
      }
    : {
        page: 'bg-[#f5f7fb] text-[#101820]',
        header: 'bg-white/90 border-[#d8deea]',
        surface: 'bg-white border-[#d8deea]',
        surfaceMuted: 'bg-[#f1f4fa] border-[#d8deea]',
        textMuted: 'text-[#5b6474]',
        footerText: 'text-[#6a7383]',
      };

  const triggerAttack = async () => {
    setIsSimulating(true);
    try {
      const response = await fetch('/api/simulate-attack', { method: 'POST' });
      if (!response.ok) {
        throw new Error(`Attack API failed: ${response.status}`);
      }
      const optimisticEvent: TarpitEvent = {
        id: -Date.now(),
        event_type: 'ALERT',
        hostname: window.location.hostname || 'dashboard',
        ip_address: '127.0.0.1',
        status: 'TRIPPED',
        created_at: new Date().toISOString(),
      };
      setPendingEvents((prev) => [optimisticEvent, ...prev].slice(0, 50));
      const relayResponse = await fetch('/api/tarpit-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_type: 'ALERT',
          hostname: optimisticEvent.hostname,
          ip_address: optimisticEvent.ip_address,
          status: optimisticEvent.status,
        }),
      });
      if (!relayResponse.ok) {
        console.error('Backend relay failed:', relayResponse.status);
      }
      const { error } = await supabase.from('tarpit_events').insert({
        event_type: 'ALERT',
        hostname: optimisticEvent.hostname,
        ip_address: optimisticEvent.ip_address,
        status: 'TRIPPED',
      });
      if (error) {
        console.error('Failed to write attack alert to Supabase:', error);
      }
      const data = await response.json();
      console.log('Attack triggered:', data);
      toast.success('Attack simulation started');
    } catch (error) {
      console.error('Failed to trigger attack:', error);
      toast.error('Failed to trigger attack');
    } finally {
      setTimeout(() => setIsSimulating(false), 2000);
    }
  };

  const startAgent = async () => {
    try {
      const response = await fetch('/api/start-agent', { method: 'POST' });
      if (!response.ok) {
        throw new Error(`Agent API failed: ${response.status}`);
      }
      console.log('Agent started');
      toast.success('Agent deployment triggered');
    } catch (error) {
      console.error('Failed to start agent:', error);
      toast.error('Failed to deploy agent');
    }
  };

  const clearAlerts = async () => {
    setIsClearingAlerts(true);
    try {
      setLiveLogCutoffMs(Date.now());
      setLiveEvents([]);
      setLastAlert(null);
      toast.success('Live attack log cleared');
    } catch (error) {
      console.error('Failed to clear alerts:', error);
      toast.error('Failed to clear alerts');
    } finally {
      setIsClearingAlerts(false);
    }
  };

  const formatTimestamp = (isoTimestamp: string) => {
    const date = new Date(isoTimestamp);
    if (Number.isNaN(date.getTime())) {
      return 'Invalid date';
    }
    const datePart = date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = date.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    return `${datePart}, ${timePart}`;
  };

  const formatLiveNow = (date: Date) => {
    const dayDate = date.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
    });
    const time = date.toLocaleTimeString(undefined, {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return `${dayDate} • ${time}`;
  };

  const computeDeviceStats = (rows: Pick<TarpitEvent, 'hostname' | 'status' | 'created_at'>[]): DeviceStats => {
    const latestByHost = new Map<string, { status: string; created_at: string }>();
    rows.forEach((row) => {
      const host = (row.hostname || 'Unknown').trim();
      const existing = latestByHost.get(host);
      if (!existing || new Date(row.created_at).getTime() >= new Date(existing.created_at).getTime()) {
        latestByHost.set(host, { status: row.status || 'PENDING', created_at: row.created_at });
      }
    });

    let isolated = 0;
    latestByHost.forEach((value) => {
      if (value.status === 'CONTAINED') isolated += 1;
    });
    const total = latestByHost.size;
    return {
      total,
      isolated,
      active: Math.max(total - isolated, 0),
    };
  };

  const getFilteredAlerts = () => {
    const now = Date.now();
    const query = alertSearch.trim().toLowerCase();
    return allEvents
      .filter((event) => event.event_type === 'ALERT')
      .filter((event) => (alertStatusFilter === 'ALL' ? true : (event.status || 'PENDING') === alertStatusFilter))
      .filter((event) => {
        if (alertTimeFilter === 'ALL') return true;
        const created = new Date(event.created_at).getTime();
        if (Number.isNaN(created)) return false;
        if (alertTimeFilter === '24H') return now - created <= 24 * 60 * 60 * 1000;
        return now - created <= 7 * 24 * 60 * 60 * 1000;
      })
      .filter((event) => {
        if (!query) return true;
        return (
          (event.hostname || '').toLowerCase().includes(query) ||
          (event.ip_address || '').toLowerCase().includes(query) ||
          (event.status || '').toLowerCase().includes(query)
        );
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  };

  const getDeviceRows = () => {
    const latestByHost = new Map<string, TarpitEvent>();
    const alertCounts = new Map<string, number>();
    allEvents.forEach((row) => {
      const host = (row.hostname || 'Unknown').trim();
      const existing = latestByHost.get(host);
      if (!existing || new Date(row.created_at).getTime() >= new Date(existing.created_at).getTime()) {
        latestByHost.set(host, row);
      }
      if (row.event_type === 'ALERT') {
        alertCounts.set(host, (alertCounts.get(host) ?? 0) + 1);
      }
    });
    return Array.from(latestByHost.entries())
      .map(([hostname, row]) => ({
        hostname,
        ip: row.ip_address || 'N/A',
        status: row.status || 'PENDING',
        lastSeen: row.created_at,
        alerts: alertCounts.get(hostname) ?? 0,
      }))
      .sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime());
  };

  const applyEvents = (rows: TarpitEvent[]) => {
    const byKey = new Map<string, TarpitEvent>();
    [...rows, ...pendingEvents].forEach((row) => {
      const key = `${row.created_at}|${row.hostname}|${row.event_type}|${row.status}`;
      if (!byKey.has(key)) byKey.set(key, row);
    });
    const merged = Array.from(byKey.values()).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setAllEvents(merged);
    const liveFiltered = merged.filter((row) => {
      if (!liveLogCutoffMs) return true;
      return new Date(row.created_at).getTime() > liveLogCutoffMs;
    });
    setLiveEvents(liveFiltered.slice(0, 120));
    setActiveTraps(merged.filter((row) => (row.status || 'PENDING') !== 'CONTAINED').length);
    setDeviceStats(computeDeviceStats(merged.map((row) => ({
      hostname: row.hostname,
      status: row.status,
      created_at: row.created_at,
    }))));
  };

  const appendEvent = (newEvent: TarpitEvent) => {
    setAllEvents((prevEvents) => {
      const merged = [newEvent, ...prevEvents].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const liveFiltered = merged.filter((row) => {
        if (!liveLogCutoffMs) return true;
        return new Date(row.created_at).getTime() > liveLogCutoffMs;
      });
      setLiveEvents(liveFiltered.slice(0, 120));
      setActiveTraps(merged.filter((row) => (row.status || 'PENDING') !== 'CONTAINED').length);
      setDeviceStats(computeDeviceStats(merged.map((row) => ({
        hostname: row.hostname,
        status: row.status,
        created_at: row.created_at,
      }))));
      return merged;
    });
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error('Failed to logout');
      return;
    }
    setUser(null);
    toast.success('Logged out');
  };

  useEffect(() => {
    const clock = window.setInterval(() => {
      setLiveNow(new Date());
    }, 1000);

    return () => window.clearInterval(clock);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSystemLoad((previous) => {
        const jitter = (Math.random() - 0.5) * 8;
        return Math.min(98, Math.max(18, Number((previous + jitter).toFixed(1))));
      });
    }, 1800);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    const getEvents = async () => {
      try {
        // Prefer backend route (can use service role); fallback to direct client query.
        const backendResponse = await fetch('/api/events');
        if (backendResponse.ok) {
          const payload = await backendResponse.json();
          const backendRows = (payload?.events ?? []) as TarpitEvent[];
          if (backendRows.length > 0) {
            applyEvents(backendRows);
            setIsConnected(true);
            return;
          }
        }

        const { data, error } = await supabase
          .from('tarpit_events')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) {
          console.error('Supabase event fetch failed:', error);
        }
        if (data && data.length > 0) {
          applyEvents(data as TarpitEvent[]);
          setIsConnected(true);
          return;
        }

        // Keep current dashboard state if read paths return empty due visibility/RLS.
        // Do not wipe existing log/history during polling.
        if (allEvents.length === 0 && pendingEvents.length > 0) {
          applyEvents([]);
        }
        setIsConnected(false);
      } catch (error) {
        console.error('Event sync failed:', error);
        setIsConnected(false);
      }
    };

    void getEvents();

    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'tarpit_events',
        },
        (payload) => {
          // Append new event without refreshing
          const newEvent = payload.new as TarpitEvent;
          appendEvent(newEvent);
          if (newEvent.event_type === 'ALERT') {
            if (showCriticalBanner) {
              setLastAlert(newEvent);
            }
            if (soundAlerts) {
              void new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=').play().catch(() => {});
            }
            toast.error(`Threat detected on ${newEvent.hostname || 'unknown host'}`, {
              description: 'Containment protocol engaged',
              duration: 5000,
            });
          }
        }
      )
      .subscribe((status) => {
        // Handle network drops gracefully
        if (status === 'SUBSCRIBED') {
          setIsConnected(true);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`WebSocket status: ${status}. Supabase disconnected.`);
          setIsConnected(false); // This updates your UI dot to red
        }
      });

    const trapPoller = window.setInterval(() => {
      if (!autoRefresh) return;
      void getEvents();
    }, 10000);

    // Cleanup on unmount
    return () => {
      listener.subscription.unsubscribe();
      window.clearInterval(trapPoller);
      void supabase.removeChannel(channel);
    };
  }, [autoRefresh, showCriticalBanner, soundAlerts, liveLogCutoffMs]);
  if (!user) {
    return <Login />;
  }
  return (
    <div className={`min-h-screen ${theme.page} font-sans selection:bg-blue-500/20 overflow-hidden relative transition-colors duration-300`}>
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: '#111827',
            color: '#E5E7EB',
            border: '1px solid rgba(255, 255, 255, 0.12)',
          },
        }}
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-10 h-72 w-72 rounded-full bg-blue-500/14 blur-[110px]" />
        <div className="absolute top-24 right-0 h-96 w-96 rounded-full bg-violet-500/12 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-indigo-500/10 blur-[120px]" />
      </div>
      
      {/* Header */}
      <header className={`border-b p-4 backdrop-blur-xl sticky top-0 z-50 transition-colors duration-300 ${theme.header}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <AleticLogo />
            <div>
              <h1 className="text-xl font-semibold tracking-tight uppercase">ALETHIC <span className="text-blue-400">v1.5</span></h1>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#9CA3AF] font-mono">Active Defence Command Center</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:gap-4">
            <button
              onClick={startAgent}
              className="px-3 py-1.5 bg-[#22C55E]/10 border border-[#22C55E]/35 text-[#22C55E] text-[10px] uppercase font-bold rounded-lg hover:bg-[#22C55E]/18 transition-all"
            >
              Deploy Agent
            </button>
            <button
              onClick={triggerAttack}
              disabled={isSimulating}
              className={`px-3 py-1.5 border text-[10px] uppercase font-bold rounded-lg transition-all ${isSimulating ? 'bg-[#EF4444]/45 border-[#EF4444]/45 text-white cursor-not-allowed' : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444]/18'}`}
            >
              {isSimulating ? 'Attack Running...' : 'Trigger Attack'}
            </button>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.45)]' : 'bg-[#EF4444]'}`} />
              <span className="text-[10px] uppercase tracking-[0.16em] font-mono text-[#9CA3AF]">
                {isConnected ? 'Supabase Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="text-[10px] uppercase tracking-[0.16em] font-mono text-[#9CA3AF] border-l border-white/10 pl-4">
              {formatLiveNow(liveNow)}
            </div>
            <button
              onClick={() => setIsDarkMode((prev) => !prev)}
              className={`ml-1 flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[10px] uppercase font-bold transition-all ${
                isDarkMode
                  ? 'bg-[#111827] border-white/10 text-[#E5E7EB] hover:border-white/20'
                  : 'bg-[#f6f8fd] border-[#d8deea] text-[#3a4557] hover:border-[#b9c4d8]'
              }`}
            >
              {isDarkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {isDarkMode ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleLogout}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[10px] uppercase font-bold transition-all ${
                isDarkMode
                  ? 'bg-[#111827] border-white/10 text-[#E5E7EB] hover:border-white/20'
                  : 'bg-[#f6f8fd] border-[#d8deea] text-[#3a4557] hover:border-[#b9c4d8]'
              }`}
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

        <nav className={`mt-4 flex flex-wrap items-center gap-2 border-t pt-4 transition-colors duration-300 ${isDarkMode ? 'border-[#1f1f1f]' : 'border-[#e2e7f0]'}`}>
          <button
            onClick={() => setActiveTab('Dashboard')}
            className={`px-4 py-2 rounded-lg text-xs uppercase tracking-widest font-semibold transition-all ${
              activeTab === 'Dashboard'
                ? 'bg-[#3B82F6]/15 border border-[#3B82F6]/40 text-[#60A5FA]'
                : isDarkMode
                  ? 'bg-[#111827] border border-white/10 text-[#9CA3AF] hover:text-[#E5E7EB] hover:border-white/20'
                  : 'bg-white border border-[#d8deea] text-[#5d6677] hover:text-[#1b2432] hover:border-[#b8c5db]'
            }`}
          >
            Dashboard
          </button>
          {activeTab !== 'Dashboard' && (
            <>
              <span className={`text-xs font-mono ${theme.textMuted}`}>/</span>
              <span className="px-4 py-2 rounded-lg text-xs uppercase tracking-widest font-semibold bg-[#3B82F6]/12 border border-[#3B82F6]/35 text-[#60A5FA]">
                {activeTab}
              </span>
            </>
          )}
        </nav>
      </header>

      <div className="max-w-[1600px] mx-auto px-4 pb-6 lg:px-6">
        <div className="flex gap-6 pt-6">
          <aside
            className={`hidden lg:flex flex-col border rounded-xl p-3 h-[calc(100vh-210px)] sticky top-[138px] transition-all duration-300 ${theme.surface} ${isSidebarCollapsed ? 'w-[84px]' : 'w-[250px]'}`}
          >
            <button
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              className={`mb-3 flex items-center justify-center rounded-lg border py-2 transition-colors ${
                isDarkMode
                  ? 'border-white/10 bg-[#111827]/90 text-[#9CA3AF] hover:text-[#E5E7EB] hover:border-white/20'
                  : 'border-[#d8deea] bg-[#f1f4fa] text-[#5d6677] hover:text-[#0f1a2d] hover:border-[#b8c5db]'
              }`}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            <div className="space-y-2">
              {NAV_TABS.map((tab) => {
                const Icon = TAB_ICONS[tab];
                const isActive = activeTab === tab;
                return (
                  <button
                    key={`sidebar-${tab}`}
                    onClick={() => setActiveTab(tab)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs uppercase tracking-widest font-semibold transition-all ${
                      isActive
                        ? 'bg-[#3B82F6]/15 border border-[#3B82F6]/40 text-[#60A5FA]'
                        : isDarkMode
                          ? 'bg-[#111827]/92 border border-white/10 text-[#9CA3AF] hover:text-[#E5E7EB] hover:border-white/20'
                          : 'bg-white border border-[#d8deea] text-[#5d6677] hover:text-[#1b2432] hover:border-[#b8c5db]'
                    } ${isSidebarCollapsed ? 'justify-center' : 'justify-start'}`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isSidebarCollapsed && <span>{tab}</span>}
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="flex-1 min-w-0">
            {activeTab !== 'Dashboard' && (
              <main>
                <section className={`border rounded-2xl p-8 min-h-[65vh] transition-colors duration-300 ${theme.surface}`}>
                  <h2 className="text-lg font-semibold tracking-tight">{activeTab}</h2>
                  <p className={`text-sm mt-2 ${theme.textMuted}`}>
                    {activeTab === 'Alert History' && `Historical view loaded. ${allEvents.length} total events available.`}
                    {activeTab === 'Devices' && 'Live endpoint posture based on the latest status per hostname.'}
                    {activeTab === 'Settings' && 'Configure notifications, retention, and response automation policies here.'}
                  </p>
                  {activeTab === 'Devices' && (
                    <div className="mt-6 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className={`rounded-xl border p-4 ${theme.surfaceMuted}`}>
                        <p className="text-xs uppercase tracking-widest text-[#888]">Total Devices</p>
                        <p className="mt-2 text-2xl font-mono">{deviceStats.total}</p>
                      </div>
                      <div className={`rounded-xl border p-4 ${theme.surfaceMuted}`}>
                        <p className="text-xs uppercase tracking-widest text-[#888]">Active</p>
                        <p className="mt-2 text-2xl font-mono text-[#22C55E]">{deviceStats.active}</p>
                      </div>
                      <div className={`rounded-xl border p-4 ${theme.surfaceMuted}`}>
                        <p className="text-xs uppercase tracking-widest text-[#888]">Isolated</p>
                        <p className="mt-2 text-2xl font-mono text-red-500">{deviceStats.isolated}</p>
                      </div>
                      </div>
                      <div className={`rounded-xl border overflow-hidden ${theme.surfaceMuted}`}>
                        <table className="w-full text-left text-xs">
                          <thead className={isDarkMode ? 'bg-[#0f172a] text-[#9CA3AF]' : 'bg-[#e9eef7] text-[#556175]'}>
                            <tr>
                              <th className="px-4 py-3">Hostname</th>
                              <th className="px-4 py-3">IP</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3">Alerts</th>
                              <th className="px-4 py-3">Last Seen</th>
                            </tr>
                          </thead>
                          <tbody>
                            {getDeviceRows().map((device) => (
                              <tr key={device.hostname} className="border-t border-white/10">
                                <td className="px-4 py-3 font-medium">{device.hostname}</td>
                                <td className="px-4 py-3 font-mono">{device.ip}</td>
                                <td className={`px-4 py-3 ${device.status === 'CONTAINED' ? 'text-[#EF4444]' : 'text-[#22C55E]'}`}>{device.status}</td>
                                <td className="px-4 py-3">{device.alerts}</td>
                                <td className="px-4 py-3">{formatTimestamp(device.lastSeen)}</td>
                              </tr>
                            ))}
                            {getDeviceRows().length === 0 && (
                              <tr>
                                <td colSpan={5} className="px-4 py-6 text-center text-[#8b93a6]">No device telemetry yet.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {activeTab === 'Settings' && (
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className={`rounded-xl border p-4 flex items-center justify-between ${theme.surfaceMuted}`}>
                        <div>
                          <p className="text-sm font-semibold">Auto Refresh Metrics</p>
                          <p className={`text-xs mt-1 ${theme.textMuted}`}>Refresh trap and device stats every 10s.</p>
                        </div>
                        <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
                      </label>
                      <label className={`rounded-xl border p-4 flex items-center justify-between ${theme.surfaceMuted}`}>
                        <div>
                          <p className="text-sm font-semibold">Critical Alert Banner</p>
                          <p className={`text-xs mt-1 ${theme.textMuted}`}>Show top-of-dashboard alert banner for new threats.</p>
                        </div>
                        <input type="checkbox" checked={showCriticalBanner} onChange={(e) => setShowCriticalBanner(e.target.checked)} />
                      </label>
                      <label className={`rounded-xl border p-4 flex items-center justify-between ${theme.surfaceMuted}`}>
                        <div>
                          <p className="text-sm font-semibold">Sound Alerts</p>
                          <p className={`text-xs mt-1 ${theme.textMuted}`}>Play a short sound when new ALERT events arrive.</p>
                        </div>
                        <input type="checkbox" checked={soundAlerts} onChange={(e) => setSoundAlerts(e.target.checked)} />
                      </label>
                    </div>
                  )}
                  {activeTab === 'Alert History' && (
                    <>
                      <div className="mt-6 grid grid-cols-1 lg:grid-cols-4 gap-3">
                        <input
                          value={alertSearch}
                          onChange={(event) => setAlertSearch(event.target.value)}
                          placeholder="Search hostname, IP, status"
                          className={`rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
                            isDarkMode
                              ? 'bg-[#141414] border-[#262626] text-[#ddd] placeholder:text-[#666] focus:border-red-500/40'
                              : 'bg-white border-[#d8deea] text-[#223] placeholder:text-[#8a93a6] focus:border-red-500/40'
                          }`}
                        />
                        <select
                          value={alertStatusFilter}
                          onChange={(event) => setAlertStatusFilter(event.target.value as 'ALL' | 'CONTAINED' | 'PENDING' | 'TRIPPED')}
                          className={`rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
                            isDarkMode
                              ? 'bg-[#141414] border-[#262626] text-[#ddd] focus:border-red-500/40'
                              : 'bg-white border-[#d8deea] text-[#223] focus:border-red-500/40'
                          }`}
                        >
                          <option value="ALL">All Statuses</option>
                          <option value="CONTAINED">Contained</option>
                          <option value="PENDING">Pending</option>
                          <option value="TRIPPED">Tripped</option>
                        </select>
                        <select
                          value={alertTimeFilter}
                          onChange={(event) => setAlertTimeFilter(event.target.value as 'ALL' | '24H' | '7D')}
                          className={`rounded-lg border px-3 py-2 text-sm outline-none transition-colors ${
                            isDarkMode
                              ? 'bg-[#141414] border-[#262626] text-[#ddd] focus:border-red-500/40'
                              : 'bg-white border-[#d8deea] text-[#223] focus:border-red-500/40'
                          }`}
                        >
                          <option value="ALL">All Time</option>
                          <option value="24H">Last 24 Hours</option>
                          <option value="7D">Last 7 Days</option>
                        </select>
                        <div className={`rounded-lg border px-3 py-2 text-sm font-mono ${isDarkMode ? 'border-[#262626] bg-[#141414] text-[#bbb]' : 'border-[#d8deea] bg-[#f1f4fa] text-[#445]'}`}>
                          Alerts: {getFilteredAlerts().length}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3">
                        {getFilteredAlerts().map((event) => (
                          <div key={event.id} className={`flex flex-wrap items-center gap-3 justify-between rounded-lg border p-3 text-xs ${isDarkMode ? 'border-[#262626] bg-[#141414]' : 'border-[#d8deea] bg-[#f1f4fa]'}`}>
                          <span className="text-[#E5E7EB]">{formatTimestamp(event.created_at)}</span>
                          <span className="text-[#EF4444]">ALERT</span>
                          <span className="font-mono text-[#9CA3AF]">{event.ip_address || 'N/A'}</span>
                          <span className="text-[#9CA3AF]">{event.hostname || 'Unknown'}</span>
                          <span className={`${event.status === 'CONTAINED' ? 'text-[#EF4444]' : 'text-[#F59E0B]'}`}>{event.status || 'PENDING'}</span>
                          </div>
                        ))}
                        {getFilteredAlerts().length === 0 && (
                          <div className={`rounded-lg border p-6 text-sm ${isDarkMode ? 'border-[#262626] bg-[#141414] text-[#888]' : 'border-[#d8deea] bg-[#f1f4fa] text-[#667]'}`}>
                            No alerts match the current filters.
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </section>
              </main>
            )}

            {activeTab === 'Dashboard' && (
              <main className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Critical Alert Banner */}
                <AnimatePresence>
                  {lastAlert && (
                    <motion.div
                      initial={{ opacity: 0, y: -20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="lg:col-span-12 bg-[#EF4444]/10 border border-[#EF4444]/35 p-4 rounded-2xl flex items-center justify-between alert-pulse backdrop-blur-xl"
                    >
                      <div className="flex items-center gap-4">
                        <AlertTriangle className="w-8 h-8 text-red-500" />
                        <div>
                          <h2 className="text-lg font-semibold text-[#EF4444] uppercase tracking-wide">Critical Intrusion Detected</h2>
                          <p className="text-sm text-[#FCA5A5] font-mono">Hostname: {lastAlert.hostname} | Action: Network Kill Switch Engaged</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setLastAlert(null)}
                        className="px-4 py-2 bg-[#EF4444] text-white text-xs font-bold uppercase rounded-lg hover:bg-[#DC2626] transition-colors"
                      >
                        Acknowledge
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Stats Grid */}
                <div className="lg:col-span-3 space-y-4">
                  <StatCard
                    icon={<Activity className="w-4 h-4 text-[#22C55E]" />}
                    title="System Load"
                    value={`${systemLoad.toFixed(1)}%`}
                    subtitle="Runtime utilization"
                    cardClass={theme.surface}
                  >
                    <div className="mt-3 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-[#22C55E] transition-all duration-500" style={{ width: `${systemLoad}%` }} />
                    </div>
                  </StatCard>

                  <StatCard
                    icon={<Lock className="w-4 h-4 text-[#F59E0B]" />}
                    title="Active Traps"
                    value={activeTraps}
                    subtitle="Live from Supabase"
                    accentClass="text-[#F59E0B]"
                    cardClass={theme.surface}
                  />

                  <StatCard
                    icon={<MonitorSmartphone className="w-4 h-4 text-[#3B82F6]" />}
                    title="Connected Devices"
                    value={deviceStats.total}
                    subtitle="Current endpoint posture"
                    cardClass={theme.surface}
                  >
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] uppercase tracking-wider font-mono">
                      <div className="rounded-md border border-[#22C55E]/35 bg-[#22C55E]/10 px-2 py-1 text-[#22C55E]">
                        Active: {deviceStats.active}
                      </div>
                      <div className="rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 px-2 py-1 text-[#EF4444]">
                        Isolated: {deviceStats.isolated}
                      </div>
                    </div>
                  </StatCard>

                  <StatCard
                    icon={<WifiOff className="w-4 h-4 text-[#EF4444]" />}
                    title="Containment"
                    value={allEvents.filter(e => e.status === 'CONTAINED').length}
                    subtitle="Hosts isolated"
                    accentClass="text-[#EF4444]"
                    cardClass={theme.surface}
                  />
                </div>

                {/* Live Feed */}
                <div className="lg:col-span-9">
                  <div className={`border rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-325px)] min-h-[420px] transition-colors duration-300 ${theme.surface}`}>
                    <div className={`p-4 border-b flex items-center justify-between transition-colors duration-300 ${theme.surfaceMuted}`}>
                      <div className="flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-[#3B82F6]" />
                        <h3 className="text-xs font-bold uppercase tracking-widest">Live Event Log</h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={clearAlerts}
                          disabled={isClearingAlerts}
                          className={`px-3 py-1 text-[10px] uppercase font-bold rounded-lg border transition-all ${
                            isClearingAlerts
                              ? 'bg-[#1d2a48] border-[#2e3f67] text-[#7d8eb6] cursor-not-allowed'
                              : 'bg-[#EF4444]/10 border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444]/18'
                          }`}
                        >
                          {isClearingAlerts ? 'Clearing...' : 'Clear Alerts'}
                        </button>
                        <span className={`text-[10px] uppercase tracking-[0.14em] font-mono ${isDarkMode ? 'text-[#9CA3AF]' : 'text-[#6a7383]'}`}>Real-time stream active</span>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-0 font-mono text-sm">
                      <table className="w-full text-left border-collapse">
                        <thead className={`sticky top-0 text-[10px] uppercase tracking-[0.14em] ${isDarkMode ? 'bg-[#111827]/98 text-[#9CA3AF]' : 'bg-[#eef2f9] text-[#6a7383] border-[#d8deea]'}`}>
                          <tr>
                            <th className="p-4 font-medium">Timestamp</th>
                            <th className="p-4 font-medium">Event</th>
                            <th className="p-4 font-medium">Hostname</th>
                            <th className="p-4 font-medium">IP Address</th>
                            <th className="p-4 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          <AnimatePresence initial={false}>
                            {liveEvents.map((event) => (
                              <motion.tr 
                                key={event.id}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                className={`hover:bg-white/[0.03] transition-colors ${event.event_type === 'ALERT' ? 'text-[#EF4444] bg-[#EF4444]/8' : ''}`}
                              >
                                <td className="p-4 text-xs text-[#9CA3AF]">{formatTimestamp(event.created_at)}</td>
                                <td className="p-4">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${event.event_type === 'ALERT' ? 'bg-[#EF4444] text-white' : 'bg-white/8 text-[#9CA3AF]'}`}>
                                    {event.event_type}
                                  </span>
                                </td>
                                <td className="p-4 font-medium text-[#E5E7EB]">{event.hostname || 'Unknown'}</td>
                                <td className="p-4 text-xs font-mono text-[#9CA3AF]">{event.ip_address || 'N/A'}</td>
                                <td className="p-4">
                                  <div className="flex items-center gap-2">
                                    <div className={`w-1.5 h-1.5 rounded-full ${event.status === 'CONTAINED' ? 'bg-[#EF4444]' : 'bg-[#F59E0B]'}`} />
                                    <span className="text-[10px] uppercase tracking-[0.12em] text-[#9CA3AF]">{event.status || 'PENDING'}</span>
                                  </div>
                                </td>
                              </motion.tr>
                            ))}
                          </AnimatePresence>
                          {liveEvents.length === 0 && (
                            <tr>
                              <td colSpan={5} className="p-12 text-center text-[#555] italic">
                                <Server className="w-8 h-8 mx-auto mb-4 opacity-20" />
                                Waiting for events...
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </main>
            )}
            </div>
          </div>
        </div>

      {/* Footer Decoration */}
      <footer className={`fixed bottom-0 left-0 w-full p-2 border-t flex justify-between items-center px-6 transition-colors duration-300 ${isDarkMode ? 'border-white/10 bg-[#0B1220]' : 'border-[#d8deea] bg-white'}`}>
        <div className={`text-[9px] uppercase tracking-[0.3em] ${theme.footerText}`}>
          Project ALETHIC // Cyber Defense // 2026
        </div>
        <div className="flex gap-4">
          <div className="w-12 h-0.5 bg-[#3B82F6]/30" />
          <div className="w-12 h-0.5 bg-[#8B5CF6]/40" />
          <div className="w-12 h-0.5 bg-[#22C55E]/45" />
        </div>
      </footer>
    </div>
  );
}
