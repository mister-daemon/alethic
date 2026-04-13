/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { supabase } from './utils/supabase';
import { Shield, AlertTriangle, Activity, Terminal, Lock, WifiOff, Server } from 'lucide-react';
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

export default function App() {
  const [events, setEvents] = useState<TarpitEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [lastAlert, setLastAlert] = useState<TarpitEvent | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isClearingAlerts, setIsClearingAlerts] = useState(false);
  const [systemLoad, setSystemLoad] = useState(42);
  const [activeTraps, setActiveTraps] = useState(12);

  const triggerAttack = async () => {
    setIsSimulating(true);
    try {
      const response = await fetch('/api/simulate-attack', { method: 'POST' });
      const data = await response.json();
      console.log('Attack triggered:', data);
    } catch (error) {
      console.error('Failed to trigger attack:', error);
    } finally {
      setTimeout(() => setIsSimulating(false), 2000);
    }
  };

  const startAgent = async () => {
    try {
      await fetch('/api/start-agent', { method: 'POST' });
      console.log('Agent started');
    } catch (error) {
      console.error('Failed to start agent:', error);
    }
  };

  const clearAlerts = async () => {
    setIsClearingAlerts(true);
    try {
      const { error } = await supabase.from('tarpit_events').delete().neq('id', 0);
      if (error) {
        throw error;
      }
      setEvents([]);
      setLastAlert(null);
      toast.success('Alerts and event log cleared');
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

  useEffect(() => {
    const interval = setInterval(() => {
      setSystemLoad((previous) => {
        const jitter = (Math.random() - 0.5) * 8;
        return Math.min(98, Math.max(18, Number((previous + jitter).toFixed(1))));
      });

      setActiveTraps((previous) => {
        const change = Math.random() > 0.6 ? (Math.random() > 0.5 ? 1 : -1) : 0;
        const baseline = 10 + Math.floor(events.length / 15);
        return Math.min(24, Math.max(6, previous + change + (baseline > previous ? 1 : 0)));
      });
    }, 1800);

    return () => clearInterval(interval);
  }, [events.length]);

  useEffect(() => {
    const getEvents = async () => {
      const { data, error } = await supabase
        .from('tarpit_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Failed to fetch initial events:', error);
        return;
      }

      if (data) {
        setEvents(data as TarpitEvent[]);
      }
    };

    void getEvents();
    setIsConnected(true);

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
          setEvents((prevEvents) => [newEvent, ...prevEvents]);
          if (newEvent.event_type === 'ALERT') {
            setLastAlert(newEvent);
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

    // Cleanup on unmount
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#ededed] font-sans selection:bg-red-500/30 overflow-hidden relative">
      <Toaster
        position="top-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: '#2b0000',
            border: '1px solid rgba(239, 68, 68, 0.4)',
          },
        }}
      />
      <div className="scanline pointer-events-none" />
      
      {/* Header */}
      <header className="border-b border-[#262626] p-4 flex items-center justify-between bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/10 rounded-lg border border-red-500/20">
            <Shield className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tighter uppercase italic">Aletic <span className="text-red-500">v1.0</span></h1>
            <p className="text-[10px] uppercase tracking-widest text-[#888] font-mono">Active Defense Command Center</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <button 
            onClick={startAgent}
            className="px-3 py-1 bg-green-500/10 border border-green-500/30 text-green-500 text-[10px] uppercase font-bold rounded hover:bg-green-500/20 transition-all"
          >
            Deploy Agent
          </button>
          <button 
            onClick={triggerAttack}
            disabled={isSimulating}
            className={`px-3 py-1 border text-[10px] uppercase font-bold rounded transition-all ${isSimulating ? 'bg-red-500/50 border-red-500 text-white cursor-not-allowed' : 'bg-red-500/10 border-red-500/30 text-red-500 hover:bg-red-500/20'}`}
          >
            {isSimulating ? 'Attack Running...' : 'Trigger Attack'}
          </button>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`} />
            <span className="text-[10px] uppercase tracking-widest font-mono text-[#888]">
              {isConnected ? 'Supabase Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="text-[10px] uppercase tracking-widest font-mono text-[#888] border-l border-[#262626] pl-6">
            {new Date().toLocaleTimeString()}
          </div>
        </div>
      </header>

      <main className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-[1600px] mx-auto">
        
        {/* Critical Alert Banner */}
        <AnimatePresence>
          {lastAlert && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="lg:col-span-12 bg-red-500/10 border border-red-500/30 p-4 rounded-xl flex items-center justify-between alert-pulse"
            >
              <div className="flex items-center gap-4">
                <AlertTriangle className="w-8 h-8 text-red-500" />
                <div>
                  <h2 className="text-lg font-bold text-red-500 uppercase italic">Critical Intrusion Detected</h2>
                  <p className="text-sm text-red-400/80 font-mono">Hostname: {lastAlert.hostname} | Action: Network Kill Switch Engaged</p>
                </div>
              </div>
              <button 
                onClick={() => setLastAlert(null)}
                className="px-4 py-2 bg-red-500 text-white text-xs font-bold uppercase rounded hover:bg-red-600 transition-colors"
              >
                Acknowledge
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats Grid */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <Activity className="w-4 h-4 text-[#888]" />
              <span className="text-[10px] uppercase tracking-widest text-[#888] font-mono">System Load</span>
            </div>
            <div className="text-3xl font-mono font-light tracking-tighter">{systemLoad.toFixed(1)}%</div>
            <div className="mt-2 h-1 bg-[#262626] rounded-full overflow-hidden">
              <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${systemLoad}%` }} />
            </div>
          </div>

          <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <Lock className="w-4 h-4 text-[#888]" />
              <span className="text-[10px] uppercase tracking-widest text-[#888] font-mono">Active Traps</span>
            </div>
            <div className="text-3xl font-mono font-light tracking-tighter">{activeTraps}</div>
            <p className="text-[10px] text-[#555] mt-2 uppercase">Monitoring sparse files...</p>
          </div>

          <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <WifiOff className="w-4 h-4 text-red-500" />
              <span className="text-[10px] uppercase tracking-widest text-[#888] font-mono">Containment</span>
            </div>
            <div className="text-3xl font-mono font-light tracking-tighter text-red-500">
              {events.filter(e => e.status === 'CONTAINED').length}
            </div>
            <p className="text-[10px] text-[#555] mt-2 uppercase">Hosts isolated</p>
          </div>
        </div>

        {/* Live Feed */}
        <div className="lg:col-span-9">
          <div className="bg-[#111] border border-[#262626] rounded-xl overflow-hidden flex flex-col h-[calc(100vh-280px)]">
            <div className="p-4 border-b border-[#262626] flex items-center justify-between bg-[#161616]">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-green-500" />
                <h3 className="text-xs font-bold uppercase tracking-widest">Live Event Log</h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={clearAlerts}
                  disabled={isClearingAlerts}
                  className={`px-3 py-1 text-[10px] uppercase font-bold rounded border transition-all ${
                    isClearingAlerts
                      ? 'bg-[#262626] border-[#333] text-[#666] cursor-not-allowed'
                      : 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'
                  }`}
                >
                  {isClearingAlerts ? 'Clearing...' : 'Clear Alerts'}
                </button>
                <span className="text-[10px] font-mono text-[#555]">Real-time stream active</span>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-0 font-mono text-sm">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#161616] text-[10px] uppercase tracking-widest text-[#555] border-b border-[#262626]">
                  <tr>
                    <th className="p-4 font-medium">Timestamp</th>
                    <th className="p-4 font-medium">Event</th>
                    <th className="p-4 font-medium">Hostname</th>
                    <th className="p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {events.map((event) => (
                      <motion.tr 
                        key={event.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`border-b border-[#262626]/50 hover:bg-white/[0.02] transition-colors ${event.event_type === 'ALERT' ? 'text-red-400 bg-red-500/5' : ''}`}
                      >
                        <td className="p-4 text-xs opacity-60">{formatTimestamp(event.created_at)}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${event.event_type === 'ALERT' ? 'bg-red-500 text-white' : 'bg-[#262626] text-[#888]'}`}>
                            {event.event_type}
                          </span>
                        </td>
                        <td className="p-4 font-medium">{event.hostname || 'Unknown'}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${event.status === 'CONTAINED' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                            <span className="text-[10px] uppercase">{event.status || 'PENDING'}</span>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                  {events.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-12 text-center text-[#555] italic">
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

      {/* Footer Decoration */}
      <footer className="fixed bottom-0 left-0 w-full p-2 border-t border-[#262626] bg-[#0a0a0a] flex justify-between items-center px-6">
        <div className="text-[9px] uppercase tracking-[0.3em] text-[#444]">
          Project Aletic // Cyber Defense // 2026
        </div>
        <div className="flex gap-4">
          <div className="w-12 h-0.5 bg-red-500/20" />
          <div className="w-12 h-0.5 bg-red-500/40" />
          <div className="w-12 h-0.5 bg-red-500/60" />
        </div>
      </footer>
    </div>
  );
}
