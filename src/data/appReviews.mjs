// Fetch once at build time. Keep review links usable if Apple is unavailable.
export const ratings = fetch('https://itunes.apple.com/lookup?id=6839471117,6781955472,6801173685,6785131602&country=kr',{signal:AbortSignal.timeout(4500)})
 .then(res=>res.json())
 .then(({results})=>Object.fromEntries(results.map(app=>[app.trackId,app])))
 .catch(()=>({}))
