'use client';

import { useState, type CSSProperties } from 'react';
import styles from './query-xray.module.css';

type Row = { name:string; city:string; industry:string; size:string; role:string };
const layers = ['Question', 'Filters', 'Records'];

export function QueryXray({ question, filters, rows, recordType, onExample }: {
  question:string; filters:[string,string][]; rows:Row[]; recordType:string; onExample:()=>void;
}) {
  const [depth, setDepth] = useState(50);
  const [evidence, setEvidence] = useState('');
  const active = Math.round(depth / 50);
  const field = filters.find(([key]) => key === evidence)?.[0] as keyof Row | undefined;
  function inspect(key:string) { setEvidence(key); setDepth(100); }
  return <details className={styles.xray}>
    <summary>Under the hood <span>Query X-ray</span></summary>
    <div className={styles.inside}>
      <label className={styles.slider}>Separate the layers <input type="range" min="0" max="100" value={depth} aria-valuetext={layers[active]} onChange={e=>setDepth(Number(e.target.value))}/></label>
      <div className={styles.switches}>{layers.map((name,i)=><button key={name} type="button" aria-pressed={active===i} onClick={()=>setDepth(i*50)}>{name}</button>)}</div>
      <div className={styles.plates} style={{'--spread':depth/100} as CSSProperties}>
        <section data-active={active===0}><h4>Original question</h4>
          {question ? <p>{question}</p> : <button type="button" onClick={onExample}>Run a sample lead search ↗</button>}</section>
        <section data-active={active===1}><h4>Active filters</h4>
          {filters.length ? filters.map(([key,value])=><button key={key} type="button" aria-pressed={field===key} onClick={()=>inspect(key)}>{key} · {value}</button>) : <p>All sample records are in scope.</p>}</section>
        <section data-active={active===2}><h4>{rows.length} matching {recordType}</h4>
          {rows.length ? <ul>{rows.map(row=><li key={row.name}>{row.name} {field && <mark>{row[field]}</mark>}</li>)}</ul> : <p>No sample records match these filters.</p>}</section>
      </div>
    </div>
  </details>;
}
