import { useEffect, useState } from "react";

/** Seconds since mount, for slow calls. */
export function Elapsed() {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="elapsed">{Math.floor((now - start) / 1000)}s</span>;
}
