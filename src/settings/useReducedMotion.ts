import { useEffect, useState } from 'react';
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion==='true');
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches || document.documentElement.dataset.reduceMotion==='true');
    query.addEventListener('change', update);
    const observer=new MutationObserver(update);
    observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});
    update();
    return () => {query.removeEventListener('change', update);observer.disconnect();};
  }, []);
  return reduced;
}
