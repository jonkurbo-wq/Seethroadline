import { useEffect, useMemo, useState } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import jsPDF from 'jspdf'
import { ArrowLeft, BusFront, Plus, Search, Download, FileSpreadsheet, FileText, Pencil, Trash2, X, LogIn, LogOut, Cloud, HardDrive, CalendarDays, Route, Users, Truck } from 'lucide-react'

type Vehicle = { id: string; vehicle_number: string; created_at?: string }
type Entry = { id: string; vehicle_id: string; entry_date: string; route_name: string; driver: string; route_boy: string }
type Profile = { user_id: string; username: string; role: 'admin' | 'staff'; status: 'pending' | 'approved' | 'rejected' }
type DeletedRecord = { id: string; table_name: 'vehicles' | 'route_entries'; record_data: any; deleted_at: string }
const STORAGE = 'akp-seetha-roadlines-v1'
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const supabase: SupabaseClient | null = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null
const today = () => { const d = new Date(); const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 10) }
const uid = () => crypto.randomUUID()
const loginEmail = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') + '@staff.seetharoadlines.com'
const pinPassword = (pin: string) => 'SeethaRoadlines-' + pin + '!'
const ADMIN_USERNAME = 'Mohammed@123'
const ADMIN_EMAIL = 'mohammed123@staff.seetharoadlines.com'
const readLocal = () => { try { return JSON.parse(localStorage.getItem(STORAGE) || '{"vehicles":[],"entries":[]}') as { vehicles: Vehicle[]; entries: Entry[] } } catch { return { vehicles: [], entries: [] } } }

export default function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [entries, setEntries] = useState<Entry[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<'vehicle' | 'entry' | null>(null)
  const [editing, setEditing] = useState<Entry | null>(null)
  const [vehicleNumber, setVehicleNumber] = useState('')
  const [form, setForm] = useState({ entry_date: today(), route_name: '', driver: '', route_boy: '' })
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authKind, setAuthKind] = useState<'staff' | 'admin'>('staff')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminView, setAdminView] = useState(false)
  const [staffRequests, setStaffRequests] = useState<Profile[]>([])
  const [deletedRecords, setDeletedRecords] = useState<DeletedRecord[]>([])
  const [authReady, setAuthReady] = useState(!supabase)
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [authOpen, setAuthOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [localReady, setLocalReady] = useState(false)
  const [notice, setNotice] = useState('')
  const cloud = !!supabase && !!user && profile?.status === 'approved'

  useEffect(() => {
    if (!supabase) {
      // Start with a clean fleet and remove the old local route records.
      localStorage.removeItem(STORAGE)
      setVehicles([])
      setEntries([])
      setLocalReady(true)
      return
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message)
      setUser(data.session?.user ?? null)
      setAuthReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setAuthReady(true)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase || !user) { setProfile(null); return }
    let cancelled = false
    supabase.from('profiles').select('user_id,username,role,status').eq('user_id', user.id).maybeSingle().then(({data,error}) => {
      if (cancelled) return
      if (error) setNotice(error.message)
      setProfile(data as Profile | null)
    })
    return () => { cancelled = true }
  }, [user?.id])
  useEffect(() => { if (profile?.role === 'admin') { loadStaffRequests(); loadDeletedRecords() } }, [profile?.role])

  useEffect(() => {
    if (!cloud || !supabase) return
    let cancelled = false
    ;(async () => {
      setBusy(true)
      const [v, e] = await Promise.all([supabase!.from('vehicles').select('*').order('vehicle_number'), supabase!.from('route_entries').select('*').order('entry_date', { ascending: false })])
      if (cancelled) return
      if (v.error || e.error) setNotice(v.error?.message || e.error?.message || 'Could not load cloud data')
      else {
        // Do not seed demo vehicles or restore old browser data into the fresh fleet.
        localStorage.removeItem(STORAGE)
        const cloudVehicles = v.data || []

                const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 1)
        const expired = (e.data || []).filter(x => new Date(x.entry_date + 'T00:00:00') < cutoff)
        if (expired.length) {
          const archived = await supabase!.from('route_entries').delete().in('id', expired.map(x => x.id))
          if (archived.error) setNotice('Older records could not be archived: ' + archived.error.message)
        }
        const refreshed = await supabase!.from('route_entries').select('*').order('entry_date', { ascending: false })
        if (refreshed.error) setNotice(refreshed.error.message)
        setVehicles(cloudVehicles); setEntries(refreshed.data || [])
      }
      setBusy(false)
    })()
    return () => { cancelled = true }
  }, [cloud, user?.id])

  useEffect(() => { if (!supabase && localReady) localStorage.setItem(STORAGE, JSON.stringify({ vehicles, entries })) }, [vehicles, entries, cloud, localReady])
  const current = vehicles.find(v => v.id === active)
  const visibleVehicles = vehicles.filter(v => v.vehicle_number.toLowerCase().includes(query.toLowerCase()))
  const currentEntries = useMemo(() => entries.filter(e => e.vehicle_id === active).sort((a,b) => b.entry_date.localeCompare(a.entry_date)), [entries, active])
  const filteredEntries = currentEntries.filter(e => [e.entry_date, e.route_name, e.driver, e.route_boy].join(' ').toLowerCase().includes(query.toLowerCase()))
  const stats = { total: currentEntries.length, month: currentEntries.filter(e => e.entry_date.slice(0,7) === today().slice(0,7)).length, drivers: new Set(currentEntries.map(e => e.driver.trim()).filter(Boolean)).size }

  async function refreshCloud() {
    if (!supabase || !user) return
    const [v,e] = await Promise.all([supabase.from('vehicles').select('*').order('vehicle_number'), supabase.from('route_entries').select('*').order('entry_date', { ascending: false })])
    if (v.error || e.error) throw new Error(v.error?.message || e.error?.message)
    setVehicles(v.data || []); setEntries(e.data || [])
  }
  async function submitAuth() {
    if (!supabase) return
    setBusy(true); setNotice('')
    if (authKind === 'admin') {
      const result = await supabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password: adminPassword })
      if (result.error) setNotice('Admin sign-in failed. Check the admin username and password.')
      else { setUser(result.data.user); setAuthOpen(false); setAdminPassword(''); setNotice('') }
      setBusy(false); return
    }
    const cleanName = username.trim().toLowerCase()
    if (!/^[a-z0-9._-]{3,24}$/.test(cleanName)) { setNotice('Staff username must be 3–24 characters and use only letters, numbers, dots, underscores or hyphens.'); setBusy(false); return }
    if (!/^\d{4}$/.test(pin)) { setNotice('Please enter your 4-digit PIN.'); setBusy(false); return }
    const email = loginEmail(cleanName)
    const password = pinPassword(pin)
    if (authMode === 'signup') {
      const result = await supabase.auth.signUp({ email, password, options: { data: { username: cleanName } } })
      if (result.error) setNotice(result.error.message)
      else {
        setNotice('Account request submitted. Please wait for admin approval before signing in.')
        if (result.data.session) await supabase.auth.signOut()
      }
    } else {
      const result = await supabase.auth.signInWithPassword({ email, password })
      if (result.error) setNotice(result.error.message)
      else {
        const {data: p,error} = await supabase.from('profiles').select('status,role').eq('user_id',result.data.user.id).maybeSingle()
        if (error || !p) { await supabase.auth.signOut(); setNotice('Your account profile is not set up. Please contact the admin.') }
        else if (p.status !== 'approved') { await supabase.auth.signOut(); setNotice(p.status === 'pending' ? 'Your account is waiting for admin approval.' : 'Your account request was rejected. Contact the admin.') }
        else { setUser(result.data.user); setAuthOpen(false); setUsername(''); setPin(''); setNotice('') }
      }
    }
    setBusy(false)
  }
  async function loadStaffRequests() {
    if (!supabase || profile?.role !== 'admin') return
    const {data,error} = await supabase.from('profiles').select('user_id,username,role,status').eq('role','staff').eq('status','pending').order('username')
    if (error) setNotice(error.message)
    else setStaffRequests((data || []) as Profile[])
  }
  function downloadFullBackup() { const backup = { format: 'AKP_LOGBOOK_BACKUP', version: 1, exported_at: new Date().toISOString(), vehicles, entries }; const blob = new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `AKP-Logbook-Backup-${today()}.json`; link.click(); URL.revokeObjectURL(url); setNotice('Full logbook backup downloaded. Save a copy outside this device, such as Google Drive.'); }
  function downloadMyData() { const backup = { format: 'AKP_LOGBOOK_BACKUP', version: 1, exported_at: new Date().toISOString(), exported_by: profile?.username || 'staff', vehicles, entries }; const blob = new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `AKP-My-Logbook-${today()}.json`; link.click(); URL.revokeObjectURL(url); setNotice('Your personal vehicles and route entries have been downloaded.') }
  async function importFullBackup(file: File) {
    if (!supabase || !user || profile?.role !== 'admin') return
    try {
      const backup = JSON.parse(await file.text())
      if (backup.format !== 'AKP_LOGBOOK_BACKUP' || !Array.isArray(backup.vehicles) || !Array.isArray(backup.entries)) throw new Error('Invalid AKP Logbook backup file.')
      if (!confirm('Import the vehicles and route entries from this backup? Existing records will not be overwritten.')) return
      setBusy(true)
      const vehiclesToRestore = backup.vehicles.map((v: any) => ({...v, user_id:v.user_id || user.id}))
      const entriesToRestore = backup.entries.map((e: any) => ({...e, user_id:e.user_id || user.id}))
      if (vehiclesToRestore.length) {
        const result = await supabase.from('vehicles').upsert(vehiclesToRestore,{onConflict:'id',ignoreDuplicates:true})
        if (result.error) throw result.error
      }
      if (entriesToRestore.length) {
        const result = await supabase.from('route_entries').upsert(entriesToRestore,{onConflict:'id',ignoreDuplicates:true})
        if (result.error) throw result.error
      }
      await refreshCloud()
      setNotice('Backup restore completed. Existing records were not overwritten.')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Backup restore failed.') }
    finally { setBusy(false) }
  }
  function chooseBackupFile() {
    const picker = document.createElement('input')
    picker.type = 'file'; picker.accept = '.json,application/json'
    picker.onchange = () => { const file = picker.files?.[0]; if (file) void importFullBackup(file) }
    picker.click()
  }
  async function loadDeletedRecords() {
    if (!supabase || profile?.role !== 'admin') return
    const {data,error} = await supabase.from('deleted_records').select('id,table_name,record_data,deleted_at').is('restored_at',null).order('deleted_at',{ascending:false})
    if (error) setNotice(error.message)
    else setDeletedRecords((data || []) as DeletedRecord[])
  }
  async function restoreRecord(id: string) {
    if (!supabase || profile?.role !== 'admin') return
    if (!confirm('Restore this deleted record to the live logbook?')) return
    setBusy(true)
    const {error} = await supabase.rpc('restore_deleted_logbook_record',{p_deleted_record_id:id})
    if (error) setNotice(error.message)
    else { setNotice('Record restored successfully.'); await refreshCloud(); await loadDeletedRecords() }
    setBusy(false)
  }
  async function decideRequest(userId: string, status: 'approved' | 'rejected') {
    if (!supabase || profile?.role !== 'admin') return
    const {error} = await supabase.from('profiles').update({status}).eq('user_id',userId)
    if (error) setNotice(error.message)
    else { setNotice(status === 'approved' ? 'Staff member approved.' : 'Staff request rejected.'); await loadStaffRequests() }
  }
  async function changeAdminPassword() {
    if (!supabase || profile?.role !== 'admin') return
    const next = window.prompt('Enter a new admin password (at least 8 characters):')
    if (!next) return
    if (next.length < 8) { setNotice('Password must be at least 8 characters.'); return }
    const {error} = await supabase.auth.updateUser({password:next})
    setNotice(error ? error.message : 'Admin password updated.')
  }
  async function addVehicle() {
    const number = vehicleNumber.trim().toUpperCase()
    if (!number) return
    if (vehicles.some(v => v.vehicle_number.toUpperCase() === number)) { setNotice('That vehicle already exists.'); return }
    const v: Vehicle = { id: uid(), vehicle_number: number }
    if (cloud && supabase) {
      const { data, error } = await supabase.from('vehicles').insert({ vehicle_number: number, user_id: user.id }).select().single()
      if (error) { setNotice(error.message); return }
      setVehicles(old => [...old, data]); v.id = data.id
    } else setVehicles(old => [...old, v])
    setVehicleNumber(''); setModal(null); setActive(v.id)
  }
  async function saveEntry() {
    if (!active || !form.entry_date || !form.route_name.trim() || !form.driver.trim()) return
    setBusy(true); setNotice('')
    try {
      if (cloud && supabase) {
        const payload = { ...form, vehicle_id: active, user_id: user.id }
        const result = editing
          ? await supabase.from('route_entries').update(payload).eq('id', editing.id).select().single()
          : await supabase.from('route_entries').insert(payload).select().single()
        if (result.error) throw result.error
        setEntries(old => editing ? old.map(e => e.id === editing.id ? result.data : e) : [result.data, ...old])
      } else {
        const item: Entry = { ...form, vehicle_id: active, id: editing?.id || uid() }
        setEntries(old => editing ? old.map(e => e.id === editing.id ? item : e) : [item, ...old])
      }
      setModal(null)
      setEditing(null)
      setForm({ entry_date: today(), route_name: '', driver: '', route_boy: '' })
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save this entry. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  async function deleteVehicle(vehicle: Vehicle) {
    const count = entries.filter(e => e.vehicle_id === vehicle.id).length
    const detail = count ? ' and its ' + count + ' route entr' + (count === 1 ? 'y' : 'ies') : ''
    if (!confirm('Delete vehicle ' + vehicle.vehicle_number + detail + '? The deleted data will be kept in the admin recovery archive.')) return
    setBusy(true); setNotice('')
    try {
      if (cloud && supabase) {
        const result = await supabase.from('vehicles').delete().eq('id', vehicle.id)
        if (result.error) throw result.error
        await refreshCloud()
        await loadDeletedRecords()
      } else {
        setVehicles(old => old.filter(v => v.id !== vehicle.id))
        setEntries(old => old.filter(e => e.vehicle_id !== vehicle.id))
      }
      setActive(null)
      setNotice('Vehicle deleted. Its vehicle and route records are available in the admin recovery archive.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete this vehicle.')
    } finally { setBusy(false) }
  }
  async function deleteEntry(entry: Entry) {
    if (!confirm('Move this route entry to the admin recovery archive? An administrator can restore it.')) return
    if (cloud && supabase) { const { error } = await supabase.from('route_entries').delete().eq('id', entry.id); if (error) { setNotice(error.message); return } }
    setEntries(old => old.filter(e => e.id !== entry.id)); if (cloud) await loadDeletedRecords()
  }
  function openEdit(e: Entry) { setEditing(e); setForm({ entry_date: e.entry_date, route_name: e.route_name, driver: e.driver, route_boy: e.route_boy }); setModal('entry') }
  function csvExport() {
    const rows = [['Date','Route Name','Driver','Route Boy'], ...currentEntries.map(e => [e.entry_date,e.route_name,e.driver,e.route_boy])]
    const csv = rows.map(row => row.map(v => '"' + String(v ?? '').replace(/"/g,'""') + '"').join(',')).join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8'})); a.download = `AKP-${current?.vehicle_number}-logbook.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  function pdfExport() {
    if (!current) return
    const doc = new jsPDF(); doc.setFontSize(18); doc.text('AKP LOG BOOK', 14, 18); doc.setFontSize(11); doc.text('SEETHA ROADLINES', 14, 26); doc.text(`Vehicle Number: ${current.vehicle_number}`, 14, 36)
    let y = 48; doc.setFontSize(10); doc.text('Date',14,y); doc.text('Route Name',42,y); doc.text('Driver',105,y); doc.text('Route Boy',153,y); y += 7; doc.line(14,y-4,196,y-4)
    currentEntries.forEach(e => { if (y > 275) { doc.addPage(); y = 20 } doc.text(e.entry_date,14,y); doc.text(doc.splitTextToSize(e.route_name,58)[0] || '',42,y); doc.text(doc.splitTextToSize(e.driver,43)[0] || '',105,y); doc.text(doc.splitTextToSize(e.route_boy,40)[0] || '',153,y); y += 8 })
    doc.save(`AKP-${current.vehicle_number}-logbook.pdf`)
  }
  const setField = (key: keyof typeof form, value: string) => setForm(old => ({ ...old, [key]: value }))

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><BusFront size={23}/></div><div><strong>AKP LOG BOOK</strong><span>SEETHA ROADLINES</span></div></div><div className="top-actions"><span className="storage-status"><span className={cloud ? 'dot online' : 'dot'} />{cloud ? 'Cloud sync' : supabase ? 'Sign in to sync' : 'This device'}</span>{supabase ? user ? <><button className="outline-btn" hidden={profile?.role !== 'admin'} onClick={() => {setAdminView(true);loadStaffRequests();loadDeletedRecords()}}>Admin panel</button><button className="icon-btn" title="Sign out" onClick={() => supabase.auth.signOut()}><LogOut size={18}/></button></> : <button className="outline-btn" onClick={() => setAuthOpen(true)}><LogIn size={16}/> Sign in</button> : null}</div></header>
    <main className="main">
      {notice && <div className="notice">{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
      {!authReady ? <section className="cloud-gate"><div className="eyebrow">PLEASE WAIT</div><h2>Opening your logbook…</h2><p>Checking your saved session.</p></section> : supabase && !user ? <section className="cloud-gate"><div className="cloud-gate-icon"><Cloud size={28}/></div><div className="eyebrow">SECURE CLOUD LOGBOOK</div><h2>Sign in to your fleet</h2><p>Each staff member can create a username and 4-digit PIN. Each staff member sees only their own vehicles and route entries. The administrator can view all staff records.</p><button className="primary-btn" onClick={() => setAuthOpen(true)}><LogIn size={17}/> Sign in / Create account</button></section> : supabase && user && !profile ? <section className="cloud-gate"><div className="eyebrow">CHECKING ACCOUNT</div><h2>Checking your access…</h2><p>Please wait while we verify your staff approval.</p></section> : profile && profile.status !== 'approved' ? <section className="cloud-gate"><div className="cloud-gate-icon"><Users size={28}/></div><div className="eyebrow">ACCOUNT APPROVAL</div><h2>{profile.status === 'pending' ? 'Waiting for admin approval' : 'Account not approved'}</h2><p>{profile.status === 'pending' ? 'Your staff account is registered, but the admin must approve it before you can open the shared logbook.' : 'Your staff account was not approved. Please contact the administrator.'}</p><button className="outline-btn" style={{color:'#35445a',borderColor:'#dfe4ea',margin:'auto'}} onClick={() => supabase?.auth.signOut()}><LogOut size={16}/> Sign out</button></section> : adminView && profile?.role === 'admin' ? <section className="admin-panel"><div className="section-heading"><div><div className="eyebrow">ADMINISTRATION</div><h2>Staff approval</h2></div><button className="outline-btn" style={{color:'#35445a',borderColor:'#dfe4ea'}} onClick={() => setAdminView(false)}>Back to logbook</button></div><p className="field-hint">Staff accounts need your approval. Staff can only access their own vehicles and route entries; you can view all records.</p><div className="backup-panel"><div><div className="eyebrow">BACKUP & RECOVERY</div><h3>Protect your logbook data</h3><p>Save a copy of all vehicles and route entries, or restore from a saved backup.</p></div><div className="backup-actions"><button className="export-btn backup-primary" onClick={downloadFullBackup}>Download full backup</button><button className="export-btn backup-secondary" onClick={chooseBackupFile}>Restore backup file</button></div></div><div className="table-card"><div className="table-scroll"><table><thead><tr><th>USERNAME</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{staffRequests.map(r => <tr key={r.user_id}><td>{r.username}</td><td>Pending</td><td><div className="row-actions"><button onClick={() => decideRequest(r.user_id,'approved')}>Approve</button><button onClick={() => decideRequest(r.user_id,'rejected')}>Reject</button></div></td></tr>)}</tbody></table></div>{!staffRequests.length && <div className="empty-state"><strong>No pending requests</strong><p>New staff requests will appear here.</p></div>}</div><button className="export-btn" style={{marginTop:14}} onClick={changeAdminPassword}>Change admin password</button><div className="section-heading recovery-heading"><div><div className="eyebrow">DATA PROTECTION</div><h2>Deleted records <span className="count">{deletedRecords.length}</span></h2></div><button className="export-btn" onClick={loadDeletedRecords}>Refresh</button></div><p className="field-hint">Deleted vehicles and route entries are kept here. Restore a vehicle before restoring its route entries.</p><div className="recovery-list">{deletedRecords.map(r => <div className="recovery-item" key={r.id}><div><strong>{r.table_name === 'vehicles' ? `Vehicle · ${r.record_data.vehicle_number}` : `Route · ${r.record_data.route_name}`}</strong><span>{r.table_name === 'route_entries' ? `${r.record_data.entry_date} · ${r.record_data.driver}` : 'Vehicle record'} · Deleted {new Date(r.deleted_at).toLocaleString('en-IN')}</span></div><button className="restore-btn" disabled={busy} onClick={() => restoreRecord(r.id)}>Restore</button></div>)}{!deletedRecords.length && <div className="empty-state"><strong>Nothing in the recovery archive</strong><p>Deleted records will appear here for recovery.</p></div>}</div></section> : !current ? <>
        <section className="hero"><div className="eyebrow">FLEET MANAGEMENT</div><h1>Your fleet,<br/><em>well documented.</em></h1><p>Keep every route, driver and daily movement in one simple logbook.</p><div className="hero-art"><div className="road-line"/><Truck size={104} strokeWidth={1.15}/></div></section>
        <div className="section-heading"><div><div className="eyebrow">YOUR FLEET</div><h2>Vehicles <span className="count">{vehicles.length}</span></h2></div><button className="primary-btn" onClick={() => setModal('vehicle')}><Plus size={18}/> Add vehicle</button></div>
        <div className="search-wrap"><Search size={18}/><input placeholder="Search vehicle number..." value={query} onChange={e => setQuery(e.target.value)}/></div>
        {profile?.role !== 'admin' && <div style={{display:'flex',justifyContent:'flex-end',marginTop:10}}><button className="export-btn" onClick={downloadMyData}><Download size={16}/> Download my data</button></div>}
        <div className="vehicle-grid">{visibleVehicles.map((v,i) => <button className="vehicle-card" key={v.id} onClick={() => {setActive(v.id);setQuery('')}}><div className="vehicle-card-top"><span className="vehicle-icon"><BusFront size={22}/></span><span className="arrow">↗</span></div><strong>{v.vehicle_number}</strong><span className="vehicle-caption">VEHICLE LOGBOOK</span><div className="vehicle-card-bottom"><span>Open logbook</span><span>→</span></div></button>)}
          <button className="add-card" onClick={() => setModal('vehicle')}><span><Plus size={24}/></span><strong>Add new vehicle</strong><small>Create another vehicle logbook</small></button>
        </div>
        {!vehicles.length && <p className="empty">No vehicles yet. Add your first vehicle to begin.</p>}
      </> : <>
        <button className="back-link" onClick={() => {setActive(null);setQuery('')}}><ArrowLeft size={17}/> All vehicles</button>
        <section className="vehicle-hero"><div><div className="eyebrow">VEHICLE LOGBOOK</div><h1>{current.vehicle_number}</h1><p>Daily route & crew records</p><button className="export-btn" style={{marginTop:12,color:"#b42318",borderColor:"#f2c7c4"}} disabled={busy} onClick={() => deleteVehicle(current)}><Trash2 size={16}/> Delete vehicle</button></div><div className="big-bus"><BusFront size={74} strokeWidth={1.2}/></div></section>
        <div className="stats-grid"><div className="stat"><span><Route size={17}/></span><strong>{stats.total}</strong><small>Total entries</small></div><div className="stat"><span><CalendarDays size={17}/></span><strong>{stats.month}</strong><small>This month</small></div><div className="stat"><span><Users size={17}/></span><strong>{stats.drivers}</strong><small>Drivers recorded</small></div></div>
        <div className="section-heading entries-heading"><div><div className="eyebrow">RECORDS</div><h2>Route entries</h2></div><button className="primary-btn" onClick={() => {setEditing(null);setForm({entry_date:today(),route_name:'',driver:'',route_boy:''});setModal('entry')}}><Plus size={18}/> Add entry</button></div>
        <div className="toolbar"><div className="search-wrap"><Search size={18}/><input placeholder="Search route, driver or date..." value={query} onChange={e => setQuery(e.target.value)}/></div><div className="export-actions"><button className="export-btn" onClick={pdfExport} disabled={!currentEntries.length}><FileText size={16}/> PDF</button><button className="export-btn" onClick={csvExport} disabled={!currentEntries.length}><FileSpreadsheet size={16}/> CSV</button></div></div>
        <div className="table-card"><div className="table-scroll"><table className="logbook-table"><thead><tr><th>DATE</th><th>ROUTE NAME</th><th>DRIVER</th><th>ROUTE BOY</th><th></th></tr></thead><tbody>{filteredEntries.map(e => <tr key={e.id}><td className="date-cell" data-label="DATE">{new Date(e.entry_date+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</td><td data-label="ROUTE NAME">{e.route_name}</td><td data-label="DRIVER">{e.driver}</td><td data-label="ROUTE BOY">{e.route_boy || '—'}</td><td><div className="row-actions"><button title="Edit" onClick={() => openEdit(e)}><Pencil size={15}/></button><button title="Delete" onClick={() => deleteEntry(e)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>{!filteredEntries.length && <div className="empty-state"><div><Route size={26}/></div><strong>{query ? 'No matching entries' : 'No route entries yet'}</strong><p>{query ? 'Try another search term.' : 'Add the first route record for this vehicle.'}</p>{!query && <button className="primary-btn" onClick={() => setModal('entry')}><Plus size={17}/> Add first entry</button>}</div>}</div>
        <p className="retention-note">Records older than one year move to the admin recovery archive and can be restored.</p>
      </>}
      <footer><span>AKP LOG BOOK <b>·</b> SEETHA ROADLINES</span><span>Simple records. Smoother journeys.</span></footer>
    </main>
    {modal && <div className="modal-backdrop" onMouseDown={e => {if(e.target===e.currentTarget)setModal(null)}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">{modal === 'vehicle' ? 'FLEET SETUP' : 'DAILY RECORD'}</div><h2>{modal === 'vehicle' ? 'Add a vehicle' : editing ? 'Edit route entry' : 'New route entry'}</h2></div><button className="icon-btn" onClick={() => setModal(null)}><X size={20}/></button></div>
      {modal === 'vehicle' ? <><label>Vehicle number</label><input className="field" autoFocus placeholder="e.g. KA 01 AB 1234" value={vehicleNumber} onChange={e => setVehicleNumber(e.target.value)} onKeyDown={e => e.key==='Enter' && addVehicle()}/><p className="field-hint">Use the vehicle registration number or your fleet number.</p><button className="primary-btn full" onClick={addVehicle}><Plus size={17}/> Create vehicle logbook</button></> : <><label>Date</label><input className="field" type="date" value={form.entry_date} onChange={e => setField('entry_date',e.target.value)}/><label>Route name</label><input className="field" placeholder="Enter route name" value={form.route_name} onChange={e => setField('route_name',e.target.value)}/><label>Driver</label><input className="field" placeholder="Enter driver name" value={form.driver} onChange={e => setField('driver',e.target.value)}/><label>Route boy</label><input className="field" placeholder="Enter route boy name" value={form.route_boy} onChange={e => setField('route_boy',e.target.value)}/><button className="primary-btn full" disabled={busy || !form.route_name.trim() || !form.driver.trim()} onClick={saveEntry}>{busy ? 'Saving...' : editing ? 'Save changes' : 'Save route entry'}</button></>}
    </div></div>}
    {authOpen && <div className="modal-backdrop" onMouseDown={e => {if(e.target===e.currentTarget)setAuthOpen(false)}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">STAFF ACCESS</div><h2>{authMode === 'signup' ? 'Create your account' : 'Welcome back'}</h2></div><button className="icon-btn" onClick={() => setAuthOpen(false)}><X size={20}/></button></div><div className="auth-tabs"><button className={authKind==='staff'?'selected':''} onClick={()=>setAuthKind('staff')}>Staff login</button><button className={authKind==='admin'?'selected':''} onClick={()=>{setAuthKind('admin');setAuthMode('signin')}}>Admin login</button></div>{authKind === 'admin' ? <><p className="field-hint">Administrator access. Use the admin username and password set up for your project.</p><label>Admin username</label><input className="field" value={ADMIN_USERNAME} readOnly/><label>Password</label><input className="field" type="password" autoComplete="current-password" value={adminPassword} onChange={e=>setAdminPassword(e.target.value)} placeholder="Enter admin password"/><button className="primary-btn full" disabled={busy || !adminPassword} onClick={submitAuth}><LogIn size={16}/> {busy?'Please wait…':'Admin sign in'}</button></> : <><p className="field-hint">Staff use a username and 4-digit PIN. New accounts require admin approval.</p><label>Username</label><input className="field" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} placeholder="Choose a username (3–24 characters)"/><label>4-digit PIN</label><input className="field" type="password" inputMode="numeric" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0,4))} placeholder="Enter 4 digits"/><button className="primary-btn full" disabled={busy || username.trim().length<3 || pin.length!==4} onClick={submitAuth}><LogIn size={16}/> {busy ? 'Please wait…' : authMode === 'signup' ? 'Create account request' : 'Sign in'}</button><button className="text-btn" disabled={busy} onClick={() => {setAuthMode(authMode === 'signup' ? 'signin' : 'signup');setNotice('')}}>{authMode === 'signup' ? 'Already have an account? Sign in' : 'New staff member? Create account'}</button></>}</div></div>}
    {busy && <div className="sync-indicator"><Cloud size={14}/> Syncing…</div>}
  </div>
}
