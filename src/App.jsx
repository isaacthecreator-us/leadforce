import React, { useState, useEffect } from 'react';
import { Upload, User, Mail, Sparkles, Copy, Check, Trash2, Plus, FileText, Loader2, Search, Download, ChevronRight, RefreshCw, Globe, Building2, Briefcase, Lightbulb, X, Linkedin, ExternalLink, Pencil, Cpu } from 'lucide-react';

const SAMPLE_CSV = `name,email,company,title,website,linkedin
Sarah Chen,sarah@techflow.io,TechFlow,VP of Engineering,techflow.io,linkedin.com/in/sarahchen
Marcus Johnson,marcus@growthly.com,Growthly,Head of Marketing,growthly.com,linkedin.com/in/marcusj
Elena Rodriguez,elena@datawise.co,DataWise Analytics,CEO,datawise.co,linkedin.com/in/elenarodriguez`;

const STORAGE_KEY = 'leadforge_settings';

export default function LeadForge() {
  // Provider state (loaded from server)
  const [providers, setProviders] = useState({});
  const [webSearchAvailable, setWebSearchAvailable] = useState(false);
  const [providersLoading, setProvidersLoading] = useState(true);
  
  // App state
  const [leads, setLeads] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [generatedEmails, setGeneratedEmails] = useState({});
  const [researchFindings, setResearchFindings] = useState({});
  const [subjectVariants, setSubjectVariants] = useState({});
  const [selectedSubjectIndex, setSelectedSubjectIndex] = useState({});
  const [isGenerating, setIsGenerating] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [activeTab, setActiveTab] = useState('upload');
  const [showResearchPanel, setShowResearchPanel] = useState({});
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [generatingProgress, setGeneratingProgress] = useState({ current: 0, total: 0, active: false });
  
  // Selected provider & model
  const [aiProvider, setAiProvider] = useState('');
  const [aiModel, setAiModel] = useState('');
  
  // Load settings from localStorage
  const [settings, setSettings] = useState(() => {
    if (typeof window === 'undefined') return getDefaultSettings();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...getDefaultSettings(), ...JSON.parse(saved) };
    } catch (e) {}
    return getDefaultSettings();
  });

  const [newLead, setNewLead] = useState({
    name: '', email: '', company: '', title: '', website: '', linkedin: '', notes: ''
  });

  function getDefaultSettings() {
    return {
      yourName: '',
      yourCompany: '',
      yourRole: '',
      productDescription: '',
      valueProposition: '',
      callToAction: 'Schedule a 15-minute call',
      tone: 'professional',
      emailLength: 'medium',
      includeWebResearch: true
    };
  }

  // Fetch available providers on mount
  useEffect(() => {
    async function fetchProviders() {
      try {
        const res = await fetch('/api/providers');
        const data = await res.json();
        setProviders(data.providers);
        setWebSearchAvailable(data.webSearchAvailable);
        
        // Set default provider
        const defaultProvider = data.defaultProvider || 'claude';
        setAiProvider(defaultProvider);
        if (data.providers[defaultProvider]) {
          setAiModel(data.providers[defaultProvider].defaultModel);
        }
      } catch (error) {
        console.error('Failed to fetch providers:', error);
      } finally {
        setProvidersLoading(false);
      }
    }
    fetchProviders();
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {}
  }, [settings]);

  // Save provider selection
  useEffect(() => {
    if (typeof window === 'undefined' || !aiProvider) return;
    try {
      localStorage.setItem('leadforge_provider', aiProvider);
      localStorage.setItem('leadforge_model', aiModel);
    } catch (e) {}
  }, [aiProvider, aiModel]);

  const handleProviderChange = (provider) => {
    setAiProvider(provider);
    if (providers[provider]) {
      setAiModel(providers[provider].defaultModel);
    }
  };

  const saveSettingsManually = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2000);
    } catch (e) {}
  };

  const parseCSV = (text) => {
    const lines = text.trim().split('\n');
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    return lines.slice(1).map((line, index) => {
      const values = line.split(',').map(v => v.trim());
      const lead = { id: Date.now() + index };
      headers.forEach((header, i) => {
        lead[header] = values[i] || '';
      });
      return lead;
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const parsed = parseCSV(event.target.result);
        setLeads(prev => [...prev, ...parsed]);
      };
      reader.readAsText(file);
    }
  };

  const handleLoadSample = () => setLeads(parseCSV(SAMPLE_CSV));

  const addManualLead = () => {
    if (newLead.name && newLead.email) {
      setLeads(prev => [...prev, { ...newLead, id: Date.now() }]);
      setNewLead({ name: '', email: '', company: '', title: '', website: '', linkedin: '', notes: '' });
    }
  };

  const removeLead = (id) => {
    setLeads(prev => prev.filter(l => l.id !== id));
    if (selectedLead?.id === id) {
      setSelectedLead(null);
      setEditMode(false);
    }
    setGeneratedEmails(prev => { const copy = { ...prev }; delete copy[id]; return copy; });
    setResearchFindings(prev => { const copy = { ...prev }; delete copy[id]; return copy; });
    setSubjectVariants(prev => { const copy = { ...prev }; delete copy[id]; return copy; });
  };

  const selectLead = (lead) => {
    setSelectedLead(lead);
    setEditMode(false);
  };

  const updateLead = (id, field, value) => {
    setLeads(prev => prev.map(lead => lead.id === id ? { ...lead, [field]: value } : lead));
    setSelectedLead(prev => prev?.id === id ? { ...prev, [field]: value } : prev);
  };

  const getInitial = (name) => name && name.length > 0 ? name.charAt(0).toUpperCase() : '?';

  // Generate email via API
  const generateEmail = async (lead) => {
    if (!settings.productDescription) {
      alert('Please fill in your product/service description first.');
      return;
    }

    if (!providers[aiProvider]?.available) {
      alert(`${providers[aiProvider]?.name || aiProvider} is not configured on the server.`);
      return;
    }

    setIsGenerating(prev => ({ ...prev, [lead.id]: true }));
    setSelectedLead(lead);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiProvider,
          model: aiModel,
          lead: {
            name: lead.name,
            email: lead.email,
            company: lead.company || '',
            title: lead.title || '',
            website: lead.website || '',
            linkedin: lead.linkedin || '',
            notes: lead.notes || ''
          },
          settings: {
            yourName: settings.yourName,
            yourCompany: settings.yourCompany,
            yourRole: settings.yourRole,
            productDescription: settings.productDescription,
            valueProposition: settings.valueProposition,
            callToAction: settings.callToAction,
            tone: settings.tone,
            emailLength: settings.emailLength
          },
          includeWebResearch: settings.includeWebResearch
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate email');
      }

      setResearchFindings(prev => ({
        ...prev,
        [lead.id]: { findings: data.findings || [], angle: data.angle || '' }
      }));

      setSubjectVariants(prev => ({
        ...prev,
        [lead.id]: data.subjects || [data.subject]
      }));

      setSelectedSubjectIndex(prev => ({ ...prev, [lead.id]: 0 }));

      setGeneratedEmails(prev => ({
        ...prev,
        [lead.id]: { subject: data.subject, body: data.body }
      }));

    } catch (error) {
      console.error('Generate error:', error);
      setGeneratedEmails(prev => ({
        ...prev,
        [lead.id]: { subject: 'Error', body: `Failed to generate: ${error.message}`, error: true }
      }));
    } finally {
      setIsGenerating(prev => ({ ...prev, [lead.id]: false }));
    }
  };

  const generateAllEmails = async () => {
    const toGenerate = leads.filter(l => !generatedEmails[l.id]);
    if (toGenerate.length === 0) return;

    setGeneratingProgress({ current: 0, total: toGenerate.length, active: true });

    for (let i = 0; i < toGenerate.length; i++) {
      setGeneratingProgress(prev => ({ ...prev, current: i + 1 }));
      await generateEmail(toGenerate[i]);
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    setGeneratingProgress({ current: 0, total: 0, active: false });
  };

  const copyToClipboard = async (lead) => {
    const email = generatedEmails[lead.id];
    if (email) {
      await navigator.clipboard.writeText(`Subject: ${email.subject}\n\n${email.body}`);
      setCopiedId(lead.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const selectSubjectVariant = (leadId, index) => {
    const variants = subjectVariants[leadId];
    if (variants && variants[index]) {
      setSelectedSubjectIndex(prev => ({ ...prev, [leadId]: index }));
      setGeneratedEmails(prev => ({
        ...prev,
        [leadId]: { ...prev[leadId], subject: variants[index] }
      }));
    }
  };

  const exportToCSV = () => {
    const rows = [['Name', 'Email', 'Company', 'Title', 'LinkedIn', 'Subject', 'Body', 'Research Findings']];
    leads.forEach(lead => {
      const email = generatedEmails[lead.id];
      const research = researchFindings[lead.id];
      if (email && !email.error) {
        rows.push([
          lead.name, lead.email, lead.company || '', lead.title || '', lead.linkedin || '',
          email.subject, email.body.replace(/\n/g, ' '), research?.findings?.join('; ') || ''
        ]);
      }
    });
    const csvContent = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `leadforge_emails_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const filteredLeads = leads.filter(lead =>
    searchQuery === '' ||
    lead.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.company?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lead.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const generatedCount = Object.keys(generatedEmails).filter(id => !generatedEmails[id]?.error).length;
  const availableProviders = Object.entries(providers).filter(([_, p]) => p.available);

  if (providersLoading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-[#0071e3] animate-spin mx-auto mb-4" />
          <p className="text-[15px] text-[#1d1d1f]">Loading LeadForge...</p>
        </div>
      </div>
    );
  }

  if (availableProviders.length === 0) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex items-center justify-center p-4" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-500" />
          </div>
          <h1 className="text-[22px] font-semibold text-[#1d1d1f] mb-2">No AI Providers Configured</h1>
          <p className="text-[15px] text-[#86868b]">
            Please add at least one API key to your environment variables:
          </p>
          <div className="mt-4 p-4 bg-white rounded-xl text-left text-[13px] font-mono">
            <p>ANTHROPIC_API_KEY=sk-ant-...</p>
            <p>GROQ_API_KEY=gsk_...</p>
            <p>GEMINI_API_KEY=AIza...</p>
            <p className="text-[#86868b] mt-2"># Optional for web search:</p>
            <p>TAVILY_API_KEY=tvly-...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7]" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", sans-serif' }}>
      <style>{`
        * { -webkit-font-smoothing: antialiased; }
        .apple-card { background: rgba(255,255,255,0.8); backdrop-filter: blur(20px); border-radius: 20px; box-shadow: 0 0 0 0.5px rgba(0,0,0,0.05), 0 2px 8px rgba(0,0,0,0.04), 0 12px 40px rgba(0,0,0,0.06); }
        .apple-input { background: rgba(255,255,255,0.9); border: 0.5px solid rgba(0,0,0,0.1); border-radius: 12px; padding: 12px 16px; font-size: 15px; color: #1d1d1f; width: 100%; transition: all 0.2s; }
        .apple-input::placeholder { color: #86868b; }
        .apple-input:focus { outline: none; border-color: #0071e3; box-shadow: 0 0 0 4px rgba(0,113,227,0.15); }
        .apple-btn { background: #0071e3; color: white; border: none; border-radius: 980px; padding: 12px 24px; font-size: 15px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: all 0.2s; }
        .apple-btn:hover { background: #0077ed; transform: scale(1.02); }
        .apple-btn:active { transform: scale(0.98); }
        .apple-btn-secondary { background: rgba(0,0,0,0.05); color: #1d1d1f; }
        .apple-btn-secondary:hover { background: rgba(0,0,0,0.08); }
        .apple-btn-small { padding: 8px 16px; font-size: 13px; }
        .apple-btn-ghost { background: transparent; color: #0071e3; padding: 8px 12px; }
        .apple-btn-ghost:hover { background: rgba(0,113,227,0.1); }
        .apple-select { appearance: none; background: rgba(255,255,255,0.9) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2386868b' d='M6 8L2 4h8z'/%3E%3C/svg%3E") no-repeat right 16px center; border: 0.5px solid rgba(0,0,0,0.1); border-radius: 12px; padding: 12px 40px 12px 16px; font-size: 15px; color: #1d1d1f; cursor: pointer; }
        .apple-select:focus { outline: none; border-color: #0071e3; box-shadow: 0 0 0 4px rgba(0,113,227,0.15); }
        .lead-item { background: rgba(255,255,255,0.6); border-radius: 16px; padding: 16px; cursor: pointer; transition: all 0.2s; border: 0.5px solid transparent; }
        .lead-item:hover { background: rgba(255,255,255,0.9); }
        .lead-item.selected { background: white; border-color: #0071e3; box-shadow: 0 0 0 3px rgba(0,113,227,0.12); }
        .tab-btn { padding: 10px 20px; font-size: 14px; font-weight: 500; color: #86868b; background: transparent; border: none; border-radius: 980px; cursor: pointer; transition: all 0.2s; }
        .tab-btn.active { color: #1d1d1f; background: rgba(0,0,0,0.05); }
        .toggle-track { width: 44px; height: 26px; background: #e5e5ea; border-radius: 13px; padding: 2px; cursor: pointer; transition: background 0.2s; }
        .toggle-track.active { background: #34c759; }
        .toggle-thumb { width: 22px; height: 22px; background: white; border-radius: 11px; box-shadow: 0 2px 4px rgba(0,0,0,0.15); transition: transform 0.2s; }
        .toggle-track.active .toggle-thumb { transform: translateX(18px); }
        .status-dot { width: 8px; height: 8px; border-radius: 4px; background: #34c759; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        textarea.apple-input { resize: none; line-height: 1.5; }
        .upload-zone { border: 2px dashed rgba(0,0,0,0.1); border-radius: 16px; transition: all 0.2s; }
        .upload-zone:hover { border-color: #0071e3; background: rgba(0,113,227,0.02); }
        .subject-chip { padding: 8px 14px; border-radius: 980px; font-size: 13px; cursor: pointer; border: 1px solid rgba(0,0,0,0.1); background: white; color: #1d1d1f; transition: all 0.2s; }
        .subject-chip:hover { border-color: #0071e3; }
        .subject-chip.selected { background: #0071e3; color: white; border-color: #0071e3; }
        .research-panel { background: linear-gradient(135deg, rgba(0,113,227,0.05) 0%, rgba(88,86,214,0.05) 100%); border-radius: 16px; border: 0.5px solid rgba(0,113,227,0.2); }
        .finding-item { padding: 10px 14px; background: white; border-radius: 10px; font-size: 14px; color: #1d1d1f; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
        .progress-bar { height: 4px; background: rgba(0,113,227,0.15); border-radius: 2px; overflow: hidden; }
        .progress-fill { height: 100%; background: #0071e3; transition: width 0.3s; }
      `}</style>

      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#f5f5f7]/80 border-b border-black/5">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0071e3] to-[#5856d6] flex items-center justify-center shadow-lg shadow-blue-500/20">
                <Mail className="w-6 h-6 text-white" strokeWidth={1.5} />
              </div>
              <div>
                <h1 className="text-[22px] font-semibold text-[#1d1d1f] tracking-tight">LeadForge</h1>
                <p className="text-[13px] text-[#86868b]">Personalized email, perfected.</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {/* Provider Selector */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/60 backdrop-blur-sm border border-black/5">
                <Cpu className="w-4 h-4 text-[#0071e3]" strokeWidth={1.5} />
                <select
                  value={aiProvider}
                  onChange={(e) => handleProviderChange(e.target.value)}
                  className="bg-transparent text-[13px] font-medium text-[#1d1d1f] outline-none cursor-pointer"
                >
                  {availableProviders.map(([key, provider]) => (
                    <option key={key} value={key}>{provider.name}</option>
                  ))}
                </select>
              </div>

              {generatedCount > 0 && (
                <button onClick={exportToCSV} className="apple-btn apple-btn-secondary apple-btn-small">
                  <Download className="w-4 h-4" strokeWidth={2} />
                  Export
                </button>
              )}
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 backdrop-blur-sm border border-black/5">
                <div className="status-dot"></div>
                <span className="text-[13px] text-[#1d1d1f] font-medium">{leads.length} leads · {generatedCount} emails</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column - Settings */}
          <div className="lg:col-span-3 space-y-6">
            <div className="apple-card p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-[13px] font-semibold text-[#86868b] uppercase tracking-wide">Your Details</h2>
                <button onClick={saveSettingsManually} className="apple-btn apple-btn-ghost apple-btn-small">
                  {settingsSaved ? <><Check className="w-3.5 h-3.5 text-[#34c759]" /><span className="text-[#34c759]">Saved</span></> : 'Save'}
                </button>
              </div>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Your name" value={settings.yourName} onChange={(e) => setSettings(s => ({ ...s, yourName: e.target.value }))} className="apple-input" />
                  <input type="text" placeholder="Your role" value={settings.yourRole} onChange={(e) => setSettings(s => ({ ...s, yourRole: e.target.value }))} className="apple-input" />
                </div>
                <input type="text" placeholder="Company name" value={settings.yourCompany} onChange={(e) => setSettings(s => ({ ...s, yourCompany: e.target.value }))} className="apple-input" />
                <textarea placeholder="Describe your product or service..." value={settings.productDescription} onChange={(e) => setSettings(s => ({ ...s, productDescription: e.target.value }))} className="apple-input h-24" />
                <textarea placeholder="What problem do you solve?" value={settings.valueProposition} onChange={(e) => setSettings(s => ({ ...s, valueProposition: e.target.value }))} className="apple-input h-20" />
                <input type="text" placeholder="Call to action" value={settings.callToAction} onChange={(e) => setSettings(s => ({ ...s, callToAction: e.target.value }))} className="apple-input" />
                
                <div className="grid grid-cols-2 gap-3">
                  <select value={settings.tone} onChange={(e) => setSettings(s => ({ ...s, tone: e.target.value }))} className="apple-select w-full">
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="casual">Casual</option>
                    <option value="formal">Formal</option>
                  </select>
                  <select value={settings.emailLength} onChange={(e) => setSettings(s => ({ ...s, emailLength: e.target.value }))} className="apple-select w-full">
                    <option value="short">Short</option>
                    <option value="medium">Medium</option>
                    <option value="long">Long</option>
                  </select>
                </div>

                {/* Model selector */}
                {providers[aiProvider]?.models && (
                  <div>
                    <label className="text-[11px] font-medium text-[#86868b] uppercase tracking-wide mb-1.5 block">Model</label>
                    <select value={aiModel} onChange={(e) => setAiModel(e.target.value)} className="apple-select w-full">
                      {providers[aiProvider].models.map(model => (
                        <option key={model.id} value={model.id}>{model.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Web Research Toggle */}
                <div className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3">
                    <Search className="w-5 h-5 text-[#0071e3]" strokeWidth={1.5} />
                    <div>
                      <span className="text-[15px] text-[#1d1d1f]">Web Research</span>
                      <p className="text-[11px] text-[#86868b]">
                        {webSearchAvailable || aiProvider === 'gemini' ? 'Available ✓' : 'Add TAVILY_API_KEY'}
                      </p>
                    </div>
                  </div>
                  <div
                    className={`toggle-track ${settings.includeWebResearch ? 'active' : ''}`}
                    onClick={() => setSettings(s => ({ ...s, includeWebResearch: !s.includeWebResearch }))}
                  >
                    <div className="toggle-thumb"></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Add Leads Card */}
            <div className="apple-card overflow-hidden">
              <div className="flex p-1 m-4 mb-0 bg-black/5 rounded-full">
                <button onClick={() => setActiveTab('upload')} className={`tab-btn flex-1 ${activeTab === 'upload' ? 'active' : ''}`}>Upload CSV</button>
                <button onClick={() => setActiveTab('manual')} className={`tab-btn flex-1 ${activeTab === 'manual' ? 'active' : ''}`}>Add Manually</button>
              </div>
              
              <div className="p-5">
                {activeTab === 'upload' ? (
                  <div className="space-y-4">
                    <label className="block cursor-pointer">
                      <div className="upload-zone p-8 text-center">
                        <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-[#0071e3]/10 flex items-center justify-center">
                          <Upload className="w-6 h-6 text-[#0071e3]" strokeWidth={1.5} />
                        </div>
                        <p className="text-[15px] text-[#1d1d1f] font-medium mb-1">Drop your CSV here</p>
                        <p className="text-[13px] text-[#86868b]">or click to browse</p>
                        <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
                      </div>
                    </label>
                    <button onClick={handleLoadSample} className="apple-btn apple-btn-secondary w-full">
                      <FileText className="w-4 h-4" strokeWidth={1.5} />Try Sample Data
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Name" value={newLead.name} onChange={(e) => setNewLead(l => ({ ...l, name: e.target.value }))} className="apple-input" />
                      <input type="email" placeholder="Email" value={newLead.email} onChange={(e) => setNewLead(l => ({ ...l, email: e.target.value }))} className="apple-input" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Company" value={newLead.company} onChange={(e) => setNewLead(l => ({ ...l, company: e.target.value }))} className="apple-input" />
                      <input type="text" placeholder="Title" value={newLead.title} onChange={(e) => setNewLead(l => ({ ...l, title: e.target.value }))} className="apple-input" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Website" value={newLead.website} onChange={(e) => setNewLead(l => ({ ...l, website: e.target.value }))} className="apple-input" />
                      <input type="text" placeholder="LinkedIn URL" value={newLead.linkedin} onChange={(e) => setNewLead(l => ({ ...l, linkedin: e.target.value }))} className="apple-input" />
                    </div>
                    <textarea placeholder="Notes..." value={newLead.notes} onChange={(e) => setNewLead(l => ({ ...l, notes: e.target.value }))} className="apple-input h-20" />
                    <button onClick={addManualLead} disabled={!newLead.name || !newLead.email} className="apple-btn w-full disabled:opacity-40">
                      <Plus className="w-4 h-4" strokeWidth={2} />Add Lead
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Middle Column - Leads List */}
          <div className="lg:col-span-3">
            <div className="apple-card h-full flex flex-col">
              <div className="p-4 border-b border-black/5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-[13px] font-semibold text-[#86868b] uppercase tracking-wide">Leads</h2>
                  {leads.length > 0 && (
                    <button onClick={generateAllEmails} disabled={generatingProgress.active} className="apple-btn apple-btn-small disabled:opacity-50">
                      {generatingProgress.active ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />{generatingProgress.current}/{generatingProgress.total}</> : <><Sparkles className="w-3.5 h-3.5" />Generate All</>}
                    </button>
                  )}
                </div>
                {leads.length > 0 && (
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#86868b]" strokeWidth={1.5} />
                    <input type="text" placeholder="Search leads..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="apple-input pl-10 py-2.5 text-[14px]" />
                  </div>
                )}
                {generatingProgress.active && (
                  <div className="mt-3 progress-bar"><div className="progress-fill" style={{ width: `${(generatingProgress.current / generatingProgress.total) * 100}%` }}></div></div>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-2">
                {leads.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-black/5 flex items-center justify-center">
                      <User className="w-8 h-8 text-[#86868b]" strokeWidth={1.5} />
                    </div>
                    <p className="text-[15px] text-[#1d1d1f] font-medium">No leads yet</p>
                    <p className="text-[13px] text-[#86868b] mt-1">Upload CSV or add manually</p>
                  </div>
                ) : (
                  filteredLeads.map((lead) => (
                    <div key={lead.id} onClick={() => selectLead(lead)} className={`lead-item ${selectedLead?.id === lead.id ? 'selected' : ''}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-[15px] font-medium text-[#1d1d1f] truncate">{lead.name}</h3>
                            {generatedEmails[lead.id] && !generatedEmails[lead.id].error && <div className="status-dot flex-shrink-0"></div>}
                            {isGenerating[lead.id] && <Loader2 className="w-4 h-4 text-[#0071e3] animate-spin flex-shrink-0" strokeWidth={2} />}
                          </div>
                          <p className="text-[13px] text-[#86868b] truncate mt-0.5">{lead.title || 'No title'}{lead.company ? ` · ${lead.company}` : ''}</p>
                          {lead.linkedin && (
                            <a href={lead.linkedin.startsWith('http') ? lead.linkedin : `https://${lead.linkedin}`} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 mt-1.5 text-[12px] text-[#0a66c2] hover:underline">
                              <Linkedin className="w-3 h-3" strokeWidth={2} />LinkedIn<ExternalLink className="w-2.5 h-2.5" strokeWidth={2} />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <button onClick={(e) => { e.stopPropagation(); generateEmail(lead); }} disabled={isGenerating[lead.id]} className="apple-btn apple-btn-small flex-1 disabled:opacity-40">
                          {isGenerating[lead.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} /> : generatedEmails[lead.id] ? <RefreshCw className="w-3.5 h-3.5" strokeWidth={2} /> : <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />}
                          {generatedEmails[lead.id] ? 'Regenerate' : 'Generate'}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); removeLead(lead.id); }} className="w-9 h-9 rounded-full flex items-center justify-center text-[#86868b] hover:text-red-500 hover:bg-red-50 transition-colors">
                          <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column - Preview */}
          <div className="lg:col-span-6">
            <div className="apple-card h-full flex flex-col">
              <div className="p-5 border-b border-black/5 flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#86868b] uppercase tracking-wide">Preview</h2>
                {selectedLead && generatedEmails[selectedLead.id] && !generatedEmails[selectedLead.id].error && (
                  <button onClick={() => copyToClipboard(selectedLead)} className="apple-btn apple-btn-secondary apple-btn-small">
                    {copiedId === selectedLead.id ? <><Check className="w-3.5 h-3.5 text-[#34c759]" /><span className="text-[#34c759]">Copied</span></> : <><Copy className="w-3.5 h-3.5" />Copy</>}
                  </button>
                )}
              </div>
              
              <div className="flex-1 overflow-y-auto scrollbar-hide p-5">
                {!selectedLead ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-to-br from-[#0071e3]/10 to-[#5856d6]/10 flex items-center justify-center">
                      <Mail className="w-8 h-8 text-[#0071e3]" strokeWidth={1.5} />
                    </div>
                    <p className="text-[15px] text-[#1d1d1f] font-medium">Select a lead</p>
                    <p className="text-[13px] text-[#86868b] mt-1">View details and generate emails</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Lead Card */}
                    <div className="bg-gradient-to-br from-black/[0.02] to-black/[0.04] rounded-2xl overflow-hidden">
                      <div className="p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#0071e3] to-[#5856d6] flex items-center justify-center shadow-lg shadow-blue-500/20">
                            <span className="text-white text-[18px] font-semibold">{getInitial(selectedLead.name)}</span>
                          </div>
                          <div>
                            <p className="text-[17px] font-semibold text-[#1d1d1f]">{selectedLead.name || 'Unnamed Lead'}</p>
                            <p className="text-[13px] text-[#86868b]">{selectedLead.title || 'No title'}{selectedLead.company ? ` at ${selectedLead.company}` : ''}</p>
                          </div>
                        </div>
                        <button onClick={() => setEditMode(!editMode)} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all ${editMode ? 'bg-[#34c759] text-white' : 'bg-black/5 text-[#1d1d1f]'}`}>
                          {editMode ? <><Check className="w-4 h-4" />Done</> : <><Pencil className="w-4 h-4" />Edit</>}
                        </button>
                      </div>
                      
                      {!editMode && (
                        <div className="px-4 pb-4 space-y-3">
                          <div className="flex flex-wrap gap-2">
                            <a href={`mailto:${selectedLead.email}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white text-[13px] text-[#1d1d1f] hover:bg-white/80 shadow-sm">
                              <Mail className="w-4 h-4 text-[#86868b]" strokeWidth={1.5} />{selectedLead.email || 'No email'}
                            </a>
                            {selectedLead.linkedin && (
                              <a href={selectedLead.linkedin.startsWith('http') ? selectedLead.linkedin : `https://${selectedLead.linkedin}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0a66c2] text-[13px] text-white shadow-sm">
                                <Linkedin className="w-4 h-4" />LinkedIn<ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {selectedLead.website && (
                              <a href={selectedLead.website.startsWith('http') ? selectedLead.website : `https://${selectedLead.website}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white text-[13px] text-[#1d1d1f] shadow-sm">
                                <Globe className="w-4 h-4 text-[#86868b]" />{selectedLead.website}<ExternalLink className="w-3 h-3 text-[#86868b]" />
                              </a>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl bg-white shadow-sm">
                              <div className="flex items-center gap-2 mb-1"><Building2 className="w-3.5 h-3.5 text-[#86868b]" /><span className="text-[11px] font-medium text-[#86868b] uppercase">Company</span></div>
                              <p className="text-[14px] text-[#1d1d1f]">{selectedLead.company || '—'}</p>
                            </div>
                            <div className="p-3 rounded-xl bg-white shadow-sm">
                              <div className="flex items-center gap-2 mb-1"><Briefcase className="w-3.5 h-3.5 text-[#86868b]" /><span className="text-[11px] font-medium text-[#86868b] uppercase">Title</span></div>
                              <p className="text-[14px] text-[#1d1d1f]">{selectedLead.title || '—'}</p>
                            </div>
                          </div>
                          {selectedLead.notes && (
                            <div className="p-3 rounded-xl bg-white shadow-sm">
                              <div className="flex items-center gap-2 mb-1"><Lightbulb className="w-3.5 h-3.5 text-[#ff9500]" /><span className="text-[11px] font-medium text-[#86868b] uppercase">Notes</span></div>
                              <p className="text-[14px] text-[#1d1d1f]">{selectedLead.notes}</p>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {editMode && (
                        <div className="px-4 pb-4 space-y-3 border-t border-black/5 pt-4">
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Name</label><input type="text" value={selectedLead.name || ''} onChange={(e) => updateLead(selectedLead.id, 'name', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Email</label><input type="email" value={selectedLead.email || ''} onChange={(e) => updateLead(selectedLead.id, 'email', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Company</label><input type="text" value={selectedLead.company || ''} onChange={(e) => updateLead(selectedLead.id, 'company', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Title</label><input type="text" value={selectedLead.title || ''} onChange={(e) => updateLead(selectedLead.id, 'title', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Website</label><input type="text" value={selectedLead.website || ''} onChange={(e) => updateLead(selectedLead.id, 'website', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                            <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">LinkedIn</label><input type="text" value={selectedLead.linkedin || ''} onChange={(e) => updateLead(selectedLead.id, 'linkedin', e.target.value)} className="apple-input py-2.5 text-[14px]" /></div>
                          </div>
                          <div><label className="text-[11px] font-medium text-[#86868b] uppercase mb-1.5 block">Notes</label><textarea value={selectedLead.notes || ''} onChange={(e) => updateLead(selectedLead.id, 'notes', e.target.value)} className="apple-input py-2.5 text-[14px] h-24" /></div>
                        </div>
                      )}
                    </div>

                    {/* Generating State */}
                    {isGenerating[selectedLead.id] && (
                      <div className="text-center py-8">
                        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gradient-to-br from-[#0071e3]/10 to-[#5856d6]/10 flex items-center justify-center">
                          <Loader2 className="w-7 h-7 text-[#0071e3] animate-spin" />
                        </div>
                        <p className="text-[15px] text-[#1d1d1f] font-medium">Crafting your email...</p>
                        {settings.includeWebResearch && <p className="text-[13px] text-[#86868b] mt-1">Researching {selectedLead.name || 'lead'}</p>}
                      </div>
                    )}

                    {/* Generate Button */}
                    {!generatedEmails[selectedLead.id] && !isGenerating[selectedLead.id] && (
                      <button onClick={() => generateEmail(selectedLead)} className="apple-btn w-full py-4 text-[16px]">
                        <Sparkles className="w-5 h-5" />Generate Personalized Email
                      </button>
                    )}

                    {/* Generated Email */}
                    {generatedEmails[selectedLead.id] && !isGenerating[selectedLead.id] && (
                      <>
                        {/* Research Panel */}
                        {showResearchPanel[selectedLead.id] && researchFindings[selectedLead.id] && (
                          <div className="research-panel p-4">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2"><Globe className="w-4 h-4 text-[#0071e3]" /><span className="text-[13px] font-semibold text-[#1d1d1f]">Research Findings</span></div>
                              <button onClick={() => setShowResearchPanel(prev => ({ ...prev, [selectedLead.id]: false }))} className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/5"><X className="w-4 h-4 text-[#86868b]" /></button>
                            </div>
                            {researchFindings[selectedLead.id].angle && (
                              <div className="mb-3 p-3 bg-white/80 rounded-xl">
                                <div className="flex items-center gap-2 mb-1"><Lightbulb className="w-3.5 h-3.5 text-[#ff9500]" /><span className="text-[11px] font-semibold text-[#86868b] uppercase">Personalization Angle</span></div>
                                <p className="text-[14px] text-[#1d1d1f]">{researchFindings[selectedLead.id].angle}</p>
                              </div>
                            )}
                            <div className="space-y-2">
                              {researchFindings[selectedLead.id].findings.map((finding, idx) => (
                                <div key={idx} className="finding-item flex items-start gap-2"><ChevronRight className="w-4 h-4 text-[#0071e3] flex-shrink-0 mt-0.5" /><span>{finding}</span></div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Subject Line Variants */}
                        {subjectVariants[selectedLead.id]?.length > 1 && (
                          <div>
                            <label className="text-[12px] font-medium text-[#86868b] uppercase mb-3 block">Subject Line Options</label>
                            <div className="flex flex-wrap gap-2">
                              {subjectVariants[selectedLead.id].map((subject, idx) => (
                                <button key={idx} onClick={() => selectSubjectVariant(selectedLead.id, idx)} className={`subject-chip ${selectedSubjectIndex[selectedLead.id] === idx ? 'selected' : ''}`}>{subject}</button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Subject */}
                        <div>
                          <label className="text-[12px] font-medium text-[#86868b] uppercase mb-2 block">Subject</label>
                          <input type="text" value={generatedEmails[selectedLead.id]?.subject || ''} onChange={(e) => setGeneratedEmails(prev => ({ ...prev, [selectedLead.id]: { ...prev[selectedLead.id], subject: e.target.value } }))} className="apple-input font-medium" />
                        </div>

                        {/* Body */}
                        <div>
                          <label className="text-[12px] font-medium text-[#86868b] uppercase mb-2 block">Message</label>
                          <textarea value={generatedEmails[selectedLead.id]?.body || ''} onChange={(e) => setGeneratedEmails(prev => ({ ...prev, [selectedLead.id]: { ...prev[selectedLead.id], body: e.target.value } }))} className="apple-input h-56 leading-relaxed" />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-2">
                          <button onClick={() => copyToClipboard(selectedLead)} className="apple-btn flex-1">
                            {copiedId === selectedLead.id ? <><Check className="w-4 h-4" />Copied!</> : <><Copy className="w-4 h-4" />Copy to Clipboard</>}
                          </button>
                          <button onClick={() => generateEmail(selectedLead)} className="apple-btn apple-btn-secondary px-4" title="Regenerate"><RefreshCw className="w-4 h-4" /></button>
                          <a href={`mailto:${selectedLead.email}?subject=${encodeURIComponent(generatedEmails[selectedLead.id]?.subject || '')}&body=${encodeURIComponent(generatedEmails[selectedLead.id]?.body || '')}`} className="apple-btn apple-btn-secondary px-4" title="Open in Mail"><Mail className="w-4 h-4" /></a>
                        </div>

                        {/* Research Toggle */}
                        {researchFindings[selectedLead.id]?.findings?.length > 0 && !showResearchPanel[selectedLead.id] && (
                          <button onClick={() => setShowResearchPanel(prev => ({ ...prev, [selectedLead.id]: true }))} className="w-full p-3 rounded-xl border border-black/5 text-[13px] text-[#86868b] hover:border-[#0071e3] hover:text-[#0071e3] flex items-center justify-center gap-2">
                            <Lightbulb className="w-4 h-4" />View research findings
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-8 text-center">
        <p className="text-[12px] text-[#86868b]">Designed for simplicity. Built for results.</p>
      </footer>
    </div>
  );
}
