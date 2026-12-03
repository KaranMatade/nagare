import type {MetadataRoute} from 'next'
export default function manifest():MetadataRoute.Manifest{return {id:'/',name:'Suvarn Labh · Digital Gold Rewards',short_name:'Suvarn Labh',start_url:'/app',display:'standalone',background_color:'#080808',theme_color:'#080808',icons:[192,512].map(size=>({src:'/icons/card-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any'}))}}
