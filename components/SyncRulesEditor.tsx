'use client'

import { useId, useState } from 'react'
import { DEFAULT_SYNC_RULES, type SyncRules } from '@/lib/sync-rules'

export default function SyncRulesEditor({ accountId, rules, destinations, onSaved }: {
  accountId: string
  rules?: SyncRules
  destinations: { account_id: string; google_email?: string; account_display_name?: string }[]
  onSaved: (rules: SyncRules) => void
}) {
  const fieldId = useId()
  const helpId = useId()
  const [showHelp, setShowHelp] = useState(false)
  const initial = rules || DEFAULT_SYNC_RULES
  const [terms, setTerms] = useState(initial.excluded_title_terms.join('\n'))
  const [modes, setModes] = useState(initial.destination_modes)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const save = async () => {
    setSaving(true)
    setStatus('')
    try {
      // Drop rules for disconnected calendars when saving.
      const destination_modes = Object.fromEntries(destinations.map(d => [d.account_id, modes[d.account_id] || 'busy']))
      const res = await fetch(`/api/accounts/${encodeURIComponent(accountId)}/mirror-config`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syncRules: { excluded_title_terms: terms.split('\n').map(t => t.trim()).filter(Boolean), destination_modes } }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not save rules.')
      onSaved(data.syncRules)
      setTerms(data.syncRules.excluded_title_terms.join('\n'))
      setModes(data.syncRules.destination_modes)
      setStatus('Rules saved.')
    } catch (err: any) { setStatus(err.message || 'Could not save rules. Try again.') }
    finally { setSaving(false) }
  }
  return <details style={{ fontSize: '0.9rem', borderTop: '1px solid #e5e5e5', paddingTop: 12 }}>
    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Privacy & event filters</summary>
    <div style={{ display: 'grid', gap: 12, padding: '12px 0' }}>
      <p style={{ margin: 0 }}>Choose what this source sends to each calendar. Busy hides event details. Event details copies the title, description, location and Google Meet link; guests are never invited.</p>
      {destinations.map(dest => <label key={dest.account_id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span style={{ overflowWrap: 'anywhere' }}>To {dest.google_email || dest.account_display_name || dest.account_id}</span>
        <select disabled={saving} value={modes[dest.account_id] || 'busy'} onChange={e => {
          setModes(prev => ({ ...prev, [dest.account_id]: e.target.value as 'busy' | 'details' })); setStatus('')
        }} style={{ padding: 8, borderRadius: 4, border: '1px solid #d5d3ce' }}>
          <option value="busy">Busy only (private)</option>
          <option value="details">Event details</option>
        </select>
      </label>)}
      {Object.values(modes).includes('details') && <p style={{ margin: 0 }}>Only choose event details for calendars where you want that information copied. Copies remain marked private, but the destination account can read them.</p>}
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label htmlFor={fieldId}>Ignore events whose title contains</label>
          <span className="cc-tooltip">
            <button type="button" className="cc-tooltip-trigger" aria-label="About title filters" aria-describedby={helpId} aria-expanded={showHelp} onClick={() => setShowHelp(open => !open)} onBlur={() => setShowHelp(false)} onKeyDown={e => { if (e.key === 'Escape') { setShowHelp(false); e.currentTarget.blur() } }} style={{ border: 0, padding: 0 }}>?</button>
            <span id={helpId} role="tooltip" className="cc-tooltip-bubble" style={{ whiteSpace: 'normal', width: 'min(280px, 70vw)', left: 'auto', right: -12, transform: 'none', zIndex: 10, ...(showHelp ? { opacity: 1 } : {}) }}>These phrases filter events sent from this calendar to your other calendars. For example, enter “Busy” to stop copying events with “Busy” in the title. The original event stays here. Events coming into this calendar are unaffected. CalConnect already skips its own copies to prevent loops.</span>
          </span>
        </div>
        <textarea id={fieldId} disabled={saving} rows={3} value={terms} onChange={e => { setTerms(e.target.value); setStatus('') }} style={{ maxWidth: 440, padding: 8, border: '1px solid #d5d3ce', borderRadius: 4 }} />
        <small>One phrase per line, up to 20. Capitalization doesn’t matter. Leave blank to allow all titles.</small>
      </div>
      <p style={{ margin: 0, color: '#666' }}>Rules apply when new events sync and existing source events change. Saving does not rewrite existing copies. Title filters also apply when syncing existing events.</p>
      <div><button type="button" disabled={saving} onClick={save} style={{ padding: '8px 16px', border: 0, borderRadius: 4, background: '#14140f', color: 'white', cursor: 'pointer' }}>{saving ? 'Saving…' : 'Save sync rules'}</button></div>
      <div role="status" aria-live="polite">{status}</div>
    </div>
  </details>
}
