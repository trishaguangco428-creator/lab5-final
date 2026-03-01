import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { useWeatherData } from '../context/WeatherContext'
import { useRiskEngine } from '../hooks/useRiskEngine'
import { ZONES } from '../data/constants'

const FACTOR_INFO = [
  { key:'zone',    label:'Zone Base Risk',      icon:'fa-map-pin',    desc:'Historical flood/landslide hazard rating for each zone', color:'var(--blue)',   max:82 },
  { key:'vuln',    label:'Vulnerability Score', icon:'fa-heart-pulse', desc:'Weighted score: Bedridden(12), PWD(10), Senior(8), Pregnant(8), Infant(7)', color:'var(--purple)', max:40 },
  { key:'evac',    label:'Evacuation Status',   icon:'fa-person-walking-arrow-right', desc:'Unaccounted adds 18 pts, Evacuated subtracts 15 pts', color:'var(--orange)', max:18 },
  { key:'hh',      label:'Household Size',      icon:'fa-users',      desc:'Larger households are harder to evacuate (+1.8/member, max 12)', color:'var(--yellow)', max:12 },
  { key:'inc',     label:'Local Incidents',     icon:'fa-triangle-exclamation', desc:'Recent incidents in the zone multiply risk (+6/incident, max 20)', color:'var(--red)', max:20 },
  { key:'weather', label:'Weather Modifier',    icon:'fa-cloud-bolt', desc:'High weather risk adds 15 pts, Medium adds 7 pts', color:'var(--blue)',   max:15 },
  { key:'season',  label:'Rainy Season Bonus',  icon:'fa-umbrella',   desc:'June–November typhoon season adds 8 points to all scores', color:'var(--blue)', max:8 },
]

function ScoreGauge({ score, size = 90, showNumber = true, forceColor = null }) {
  const color = forceColor || (
    score >= 75 ? 'var(--red)'
    : score >= 50 ? 'var(--orange)'
    : score >= 25 ? 'var(--yellow,#eab308)'
    : 'var(--green)'
  )
  const radius = (size / 2) - 8
  const circ = 2 * Math.PI * radius
  const dashOffset = circ - (score / 100) * circ
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="var(--bg-el)" strokeWidth={8} />
      <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke={color} strokeWidth={10}
        strokeDasharray={circ} strokeDashoffset={dashOffset}
        strokeLinecap="round" style={{ transition: 'stroke-dashoffset .6s ease, stroke .4s ease' }} />
      {showNumber && (
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle"
          style={{ fill: color, fontSize: 16, fontWeight: 800, transform: 'rotate(90deg)', transformOrigin: 'center', fontFamily: 'var(--disp)' }}>
          {score}
        </text>
      )}
    </svg>
  )
}


function RiskBar({ label, value, max, color, desc }) {
  const pct = Math.min(Math.round((value / max) * 100), 100)
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: 'var(--t2)', fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color }}>{value} / {max} pts</span>
      </div>
      <div style={{ height: 6, background: 'var(--bg-el)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 3, transition: 'width .4s ease' }} />
      </div>
      {desc && <div style={{ fontSize: 10.5, color: 'var(--t3)', marginTop: 2 }}>{desc}</div>}
    </div>
  )
}

export default function RiskIntelligencePage() {
  const { incidents, residents, evacCenters } = useApp()
  const weather = useWeatherData()
  const { residentRisks, zoneRisks, highCount, mediumCount, lowCount, overallScore, isRainySeason, highIncidents, mediumIncidents, lowIncidents, totalActive } = useRiskEngine(residents, incidents, weather)

  const [tab,         setTab]         = useState('overview')
  const [filterZone,  setFilterZone]  = useState('All')
  const [filterLevel, setFilterLevel] = useState('All')
  const [search,      setSearch]      = useState('')
  const [expandZone,  setExpandZone]  = useState(null)

  const shownResidents = residentRisks.filter(r => {
    const mz = filterZone  === 'All' || r.zone      === filterZone
    const ml = filterLevel === 'All' || r.riskLabel === filterLevel
    const mq = (r.name||'').toLowerCase().includes(search.toLowerCase())
    return mz && ml && mq
  })

  // Circle color = whichever category has the MOST count wins
  const unaccountedCount = residents.filter(r => r.evacuationStatus === 'Unaccounted').length
  const dominant = [
    { label: 'HIGH',        count: highIncidents,   color: 'var(--red)',            gcolor: '#e84855' },
    { label: 'MEDIUM',      count: mediumIncidents, color: 'var(--orange)',         gcolor: '#f97316' },
    { label: 'LOW',         count: lowIncidents,    color: 'var(--green)',          gcolor: '#22c55e' },
    { label: 'UNACCOUNTED', count: unaccountedCount,color: 'var(--yellow,#eab308)', gcolor: '#eab308' },
  ].reduce((a, b) => b.count > a.count ? b : a, { label: 'LOW', count: 0, color: 'var(--green)', gcolor: '#22c55e' })

  const overallColor = dominant.color
  const overallLabel = dominant.label
  const overallGColor = dominant.gcolor

  const riskColor = score =>
    score >= 75 ? 'var(--red)' : score >= 50 ? 'var(--orange)' : score >= 25 ? 'var(--yellow,#eab308)' : 'var(--green)'

  return (
    <div>
      <div className="page-hdr">
        <div>
          <div className="page-title">Risk Intelligence</div>
          <div className="page-sub">
            
            {isRainySeason && <span className="badge bd-warning" style={{ marginLeft: 10, fontSize: 10 }}>🌧 Rainy Season Active</span>}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'var(--bg-inp)', border: '1px solid var(--border)', borderRadius: 9 }}>
          <i className={'fa-solid ' + (weather.icon||'fa-cloud')} style={{ color: 'var(--blue)' }}></i>
          <span style={{ fontSize: 12, color: 'var(--t2)' }}>Weather:</span>
          <span className={`risk-chip risk-${(weather.riskLevel||'low').toLowerCase()}`}>{weather.riskLevel}</span>
          <span style={{ fontSize: 11, color: 'var(--t3)' }}>{weather.temp}°C · {weather.windKph} km/h</span>
        </div>
      </div>

     

      {/* Top KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr 1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
        {/* Overall score gauge */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: '.5px' }}>Overall Risk</div>
          <ScoreGauge score={overallScore} size={110} showNumber={false} forceColor={overallGColor} />
          <span style={{ fontSize: 12, fontWeight: 800, color: overallColor, letterSpacing: '.5px' }}>{overallLabel}</span>
          <div style={{ display: 'flex', gap: 8, fontSize: 11, fontWeight: 700, marginTop: 2 }}>
            <span style={{ color: 'var(--red)' }}>🔴 {highIncidents}</span>
            <span style={{ color: 'var(--orange)' }}>🟠 {mediumIncidents}</span>
            <span style={{ color: 'var(--green)' }}>🟢 {lowIncidents}</span>
            <span style={{ color: 'var(--yellow,#eab308)' }}>🟡 {unaccountedCount}</span>
          </div>
        </div>
        {/* KPI cards */}
        {(() => {
          const unaccountedResidents = residents.filter(r => r.evacuationStatus === 'Unaccounted').length
          const unaccountedTotal = unaccountedResidents + incidents.filter(i => i.status === 'Pending' || i.status === 'Active').length
          return [
            ['High',     highIncidents,    'var(--red)',    'fa-triangle-exclamation', `${highIncidents} high severity total`],
            ['Medium',   mediumIncidents,  'var(--orange)', 'fa-circle-exclamation',   `${mediumIncidents} medium severity total`],
            ['Low',      lowIncidents,     'var(--green)',  'fa-circle-check',          `${lowIncidents} low severity total`],
            ['Unaccounted', unaccountedResidents, 'var(--yellow)', 'fa-person-circle-question', `${totalActive} active/pending incidents`],
          ].map(([l,v,c,ico,sub])=>(
            <div key={l} className="stat-card" style={{ borderColor: c + '22' }}>
              <div className="stat-ico" style={{ background: c + '1a' }}>
                <i className={`fa-solid ${ico}`} style={{ color: c, fontSize: 18 }}></i>
              </div>
              <div>
                <div className="stat-val" style={{ color: c }}>{v}</div>
                <div className="stat-lbl">{l}</div>
                <div style={{ fontSize: 10.5, color: 'var(--t3)', marginTop: 2 }}>{sub}</div>
              </div>
            </div>
          ))
        })()}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 7, marginBottom: 18 }}>
        {[
          ['overview',   'fa-chart-pie',   'Overview & Model'],
          ['zones',      'fa-map-pin',     'Zone Analysis'],
          ['residents',  'fa-users',       'Resident Risk Scores'],
        ].map(([k,ico,lbl])=>(
          <button key={k} type="button"
            className={'btn btn-sm '+(tab===k?'btn-primary':'btn-secondary')}
            onClick={()=>setTab(k)}>
            <i className={'fa-solid '+ico}></i> {lbl}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ──────────────────────────────────────────────────── */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {/* Risk Distribution */}
          <div className="card">
            <div className="sec-title"><i className="fa-solid fa-chart-bar"></i> Risk Distribution</div>
            {(() => {
              const highTotal   = highCount   + highIncidents
              const medTotal    = mediumCount + mediumIncidents
              const lowTotal    = lowCount    + lowIncidents
              const grandTotal  = highTotal + medTotal + lowTotal
              return [
                ['HIGH',   highTotal,  'var(--red)',    'danger'],
                ['MEDIUM', medTotal,   'var(--orange)', 'warning'],
                ['LOW',    lowTotal,   'var(--green)',  'success'],
              ].map(([lbl, count, color, cls]) => {
                const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0
                return (
                  <div key={lbl} style={{ marginBottom: 14 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom: 4 }}>
                      <span className={`badge bd-${cls}`}>{lbl}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color }}>
                        {count} total ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: 12, background:'var(--bg-el)', borderRadius: 6, overflow:'hidden' }}>
                      <div style={{ width:`${pct}%`, height:'100%', background:color, borderRadius:6, transition:'width .5s ease' }} />
                    </div>
                    <div style={{ fontSize: 10.5, color:'var(--t3)', marginTop: 3 }}>
                      {lbl === 'HIGH'   && `${highIncidents} incidents · ${highCount} residents`}
                      {lbl === 'MEDIUM' && `${mediumIncidents} incidents · ${mediumCount} residents`}
                      {lbl === 'LOW'    && `${lowIncidents} incidents · ${lowCount} residents`}
                    </div>
                  </div>
                )
              })
            })()}
          </div>

          {/* Current Conditions */}
          <div className="card">
            <div className="sec-title"><i className="fa-solid fa-cloud-bolt"></i> Current Conditions (Live Modifiers)</div>
            {[
              ['Weather Risk',      weather.riskLevel,                           weather.riskLevel==='High'?'var(--red)':weather.riskLevel==='Medium'?'var(--orange)':'var(--green)'],
              ['Temperature',       weather.temp + '°C',                         'var(--blue)'],
              ['Wind Speed',        weather.windKph + ' km/h',                   'var(--blue)'],
              ['Humidity',          weather.humidity + '%',                       'var(--blue)'],
              ['Rainy Season',      isRainySeason ? 'Yes (+8 pts)' : 'No',       isRainySeason ? 'var(--orange)' : 'var(--green)'],
              ['Active Incidents',  incidents.filter(i=>['Active','Pending'].includes(i.status)).length + ' total', 'var(--red)'],
              ['Evac Centers Open', evacCenters.filter(c=>c.status==='Open').length + ' / ' + evacCenters.length, 'var(--green)'],
            ].map(([l,v,c])=>(
              <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'7px 0', borderBottom:'1px solid var(--border)', fontSize:12.5 }}>
                <span style={{ color:'var(--t2)' }}>{l}</span>
                <strong style={{ color:c }}>{v}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ZONE ANALYSIS TAB ──────────────────────────────────────────────── */}
      {tab === 'zones' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 14 }}>
          {zoneRisks.map(z => {
            const isExpanded = expandZone === z.zone
            return (
              <div key={z.zone} className="card" style={{ borderColor: z.riskColor + '30' }}>
                <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom: 12, cursor:'pointer' }}
                  onClick={()=>setExpandZone(isExpanded ? null : z.zone)}>
                  <div style={{ display:'flex', alignItems:'center', gap: 10 }}>
                    <ScoreGauge score={z.computedScore} size={68} />
                    <div>
                      <div style={{ fontWeight:800, fontSize:16, color:'var(--t1)' }}>{z.zone}</div>
                      <span className={`badge bd-${z.riskLabel==='HIGH'?'danger':z.riskLabel==='MEDIUM'?'warning':'success'}`}>
                        {z.riskLabel} RISK
                      </span>
                      <div style={{ fontSize:11.5, color:'var(--t2)', marginTop:4 }}>Main hazard: <strong style={{color:z.riskColor}}>{z.mainHazard}</strong></div>
                    </div>
                  </div>
                  <i className={`fa-solid fa-chevron-${isExpanded?'up':'down'}`} style={{ color:'var(--t3)', fontSize:11, marginTop:4 }}></i>
                </div>

                {/* Quick stats */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, marginBottom:10 }}>
                  {[
                    [z.totalResidents,   'Residents',   'var(--blue)'],
                    [z.vulnerableCount,  'Vulnerable',  'var(--purple)'],
                    [z.unaccountedCount, 'Unaccounted', 'var(--red)'],
                    [z.evacuatedCount,   'Evacuated',   'var(--green)'],
                    [z.activeIncidents,  'Active Inc.', 'var(--red)'],
                    [z.totalIncidents,   'Total Inc.',  'var(--orange)'],
                  ].map(([v,l,c])=>(
                    <div key={l} style={{ background:'var(--bg-el)', borderRadius:8, padding:'7px 9px', textAlign:'center' }}>
                      <div style={{ fontWeight:800, fontSize:16, color:c }}>{v}</div>
                      <div style={{ fontSize:10, color:'var(--t3)', marginTop:1 }}>{l}</div>
                    </div>
                  ))}
                </div>

                {/* Hazard bars */}
                <div style={{ display:'flex', gap:8 }}>
                  {[
                    ['Flood',     z.flood,     {High:'var(--red)',Medium:'var(--orange)',Low:'var(--green)'}[z.flood]||'var(--t3)'],
                    ['Landslide', z.landslide, {High:'var(--red)',Medium:'var(--orange)',Low:'var(--green)'}[z.landslide]||'var(--t3)'],
                    ['Storm',     z.storm,     {High:'var(--red)',Medium:'var(--orange)',Low:'var(--green)'}[z.storm]||'var(--t3)'],
                  ].map(([haz,lvl,c])=>(
                    <div key={haz} style={{ flex:1, textAlign:'center' }}>
                      <div style={{ fontSize:10, color:'var(--t3)', marginBottom:3 }}>{haz}</div>
                      <div style={{ fontSize:11.5, fontWeight:700, color:c }}>{lvl}</div>
                    </div>
                  ))}
                </div>

                {/* Expanded details */}
                {isExpanded && (
                  <div style={{ marginTop:14, paddingTop:14, borderTop:'1px solid var(--border)' }}>
                    <div style={{ fontSize:12.5, color:'var(--t2)', lineHeight:1.7 }}>{z.description}</div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── RESIDENT RISK TABLE TAB ─────────────────────────────────────────── */}
      {tab === 'residents' && (
        <div>
          {/* Merge residents + incidents into one risk list */}
          {(() => {
            // Build incident rows as risk entries
            const incidentRows = incidents
              .filter(i => i.reporter && i.reporter.trim())
              .map(i => ({
                id:              'inc-' + i.id,
                name:            i.reporter,
                zone:            i.zone,
                type:            'incident',
                incidentType:    i.type,
                severity:        i.severity,
                status:          i.status,
                score:           i.severity === 'High' ? 80 : i.severity === 'Medium' ? 50 : 20,
                riskLabel:       i.severity === 'High' ? 'HIGH' : i.severity === 'Medium' ? 'MEDIUM' : 'LOW',
                riskColor:       i.severity === 'High' ? 'var(--red)' : i.severity === 'Medium' ? 'var(--orange)' : 'var(--green)',
                evacuationStatus: i.status,
                vulnerabilityTags: [],
                householdMembers: '—',
              }))

            // Merge and sort by score desc
            const allRows = [...residentRisks, ...incidentRows]
              .sort((a,b) => b.score - a.score)
              .filter(r => {
                const mz = filterZone  === 'All' || r.zone      === filterZone
                const ml = filterLevel === 'All' || r.riskLabel === filterLevel
                const mq = (r.name||'').toLowerCase().includes(search.toLowerCase())
                return mz && ml && mq
              })

            return (
              <>
                <div className="filter-row" style={{ marginBottom: 14 }}>
                  <div className="search-wrap" style={{ flex: 1, maxWidth: 300 }}>
                    <i className="fa-solid fa-magnifying-glass"></i>
                    <input className="form-control search-inp" placeholder="Search by name..." value={search} onChange={e=>setSearch(e.target.value)} />
                  </div>
                  <select className="form-control" style={{ width: 140 }} value={filterZone} onChange={e=>setFilterZone(e.target.value)}>
                    <option value="All">All Zones</option>
                    {ZONES.map(z=><option key={z} value={z}>{z}</option>)}
                  </select>
                  <select className="form-control" style={{ width: 140 }} value={filterLevel} onChange={e=>setFilterLevel(e.target.value)}>
                    <option value="All">All Risk Levels</option>
                    <option value="HIGH">High Risk</option>
                    <option value="MEDIUM">Medium Risk</option>
                    <option value="LOW">Low Risk</option>
                  </select>
                  <span style={{ fontSize:12, color:'var(--t2)', flexShrink:0 }}>{allRows.length} results</span>
                </div>

                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div className="tbl-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Name</th>
                          <th>Zone</th>
                          <th>Source</th>
                          <th>Risk Score</th>
                          <th>Risk Level</th>
                          <th>Status</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allRows.slice(0,100).map((r, i) => {
                          const barColor = r.riskColor
                          return (
                            <tr key={r.id}>
                              <td><span style={{ fontSize:12, fontWeight:700, color:'var(--t3)' }}>#{i+1}</span></td>
                              <td>
                                <span style={{ fontWeight:600, color:'var(--t1)' }}>{r.name}</span>
                                {(r.vulnerabilityTags||[]).length>0 && <span style={{ marginLeft:5, fontSize:10, color:'var(--purple)' }}>⚠</span>}
                              </td>
                              <td><span style={{ color:'var(--t2)', fontSize:12.5 }}>{r.zone}</span></td>
                              <td>
                                {r.type === 'incident'
                                  ? <span className="badge bd-warning" style={{ fontSize:10 }}>⚠ {r.incidentType}</span>
                                  : <span className="badge bd-info" style={{ fontSize:10 }}>👤 Resident</span>}
                              </td>
                              <td>
                                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                                  <div style={{ width:70, height:6, background:'var(--bg-el)', borderRadius:3, overflow:'hidden' }}>
                                    <div style={{ width:`${r.score}%`, height:'100%', background:barColor, borderRadius:3 }} />
                                  </div>
                                  <span style={{ fontWeight:800, color:barColor, fontSize:13, minWidth:28 }}>{r.score}</span>
                                </div>
                              </td>
                              <td>
                                <span className={`badge bd-${r.riskLabel==='HIGH'?'danger':r.riskLabel==='MEDIUM'?'warning':'success'}`}>
                                  {r.riskLabel}
                                </span>
                              </td>
                              <td>
                                <span className={`badge bd-${
                                  r.evacuationStatus==='Safe'||r.evacuationStatus==='Resolved' ? 'success'
                                  : r.evacuationStatus==='Evacuated'||r.evacuationStatus==='Responded' ? 'info'
                                  : r.evacuationStatus==='Verified' ? 'purple'
                                  : 'danger'}`}>
                                  {r.evacuationStatus}
                                </span>
                              </td>
                              <td>
                                {r.type === 'incident'
                                  ? <span style={{ fontSize:11, color:'var(--t3)' }}>{r.severity} severity</span>
                                  : <div style={{ display:'flex', flexWrap:'wrap', gap:3 }}>
                                      {(r.vulnerabilityTags||[]).map(t=>(
                                        <span key={t} className="badge bd-purple" style={{ fontSize:9 }}>{t}</span>
                                      ))}
                                      {!(r.vulnerabilityTags||[]).length && <span style={{ color:'var(--t3)', fontSize:11 }}>—</span>}
                                    </div>}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  {allRows.length === 0 && (
                    <div className="empty-state">
                      <i className="fa-solid fa-users"></i>
                      <p>No records match this filter.</p>
                    </div>
                  )}
                </div>
              </>
            )
          })()}
        </div>
      )}
    </div>
  )
}