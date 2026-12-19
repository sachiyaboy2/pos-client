import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

const dateFmt = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo",
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric",
});

const shortDateFmt = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo",
  weekday: "short",
  month: "short",
  day: "numeric",
});

const timeFmt = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

export default function ColomboClock({ variant = "topbar" }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const msToNextSec = 1000 - (Date.now() % 1000);
    let intervalId;
    const timeoutId = setTimeout(() => {
      tick();
      intervalId = setInterval(tick, 1000);
    }, msToNextSec);
    return () => {
      clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  if (variant === "hero") {
    return (
      <div className="vz-clock-card" aria-label="Current date and time in Asia/Colombo">
        <div className="vz-clock-icon">
          <Clock size={18} />
        </div>
        <div>
          <strong className="vz-clock-time">{timeFmt.format(now)}</strong>
          <small className="vz-clock-date">
            {dateFmt.format(now)} · Asia/Colombo
          </small>
        </div>
      </div>
    );
  }

  return (
    <div className="vz-clock-pill" aria-label="Current time in Asia/Colombo">
      <Clock size={14} />
      <span className="vz-clock-pill-date">{shortDateFmt.format(now)}</span>
      <span className="vz-clock-pill-sep">·</span>
      <strong className="vz-clock-pill-time">{timeFmt.format(now)}</strong>
      <span className="vz-clock-pill-tz">IST</span>
    </div>
  );
}
