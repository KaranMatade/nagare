'use client'
import {useEffect} from 'react'
export default function ScanVisit({slug}:{slug:string}){useEffect(()=>{try{const key='sl-shop-visit-'+slug;if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');fetch('/api/shop-visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug}),keepalive:true}).catch(()=>{})}catch{/* Enrollment also works when browser storage is unavailable. */}},[slug]);return null}
export {ScanVisit}
