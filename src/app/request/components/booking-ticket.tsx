"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

const CheckCircleIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const DashedLine = () => (
  <div className="w-full border-t-2 border-dashed border-border" aria-hidden="true" />
);

const Barcode = ({ value }: { value: string }) => {
  const hashCode = (s: string) =>
    s.split("").reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
  const seed = hashCode(value);
  const random = (s: number) => {
    const x = Math.sin(s) * 10000;
    return x - Math.floor(x);
  };

  const bars = Array.from({ length: 60 }).map((_, index) => {
    const rand = random(seed + index);
    const width = rand > 0.7 ? 2.5 : 1.5;
    return { width };
  });

  const spacing = 1.5;
  const totalWidth = bars.reduce((acc, bar) => acc + bar.width + spacing, 0) - spacing;
  const svgWidth = 250;
  const svgHeight = 70;
  let currentX = (svgWidth - totalWidth) / 2;

  return (
    <div className="flex flex-col items-center py-2">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        aria-label={`Barcode for request ${value}`}
        className="fill-current text-foreground"
      >
        {bars.map((bar, index) => {
          const x = currentX;
          currentX += bar.width + spacing;
          return <rect key={index} x={x} y="10" width={bar.width} height="50" />;
        })}
      </svg>
      <p className="mt-2 text-sm tracking-[0.3em] text-muted-foreground">{value}</p>
    </div>
  );
};

const ConfettiExplosion = () => {
  const confettiCount = 100;
  const colors = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#8b5cf6", "#f97316"];
  const seededRandom = (seed: number) => {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  return (
    <>
      <style>
        {`
          @keyframes fall {
            0% {
                transform: translateY(-10vh) rotate(0deg);
                opacity: 1;
            }
            100% {
              transform: translateY(110vh) rotate(720deg);
              opacity: 0;
            }
          }
        `}
      </style>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        {Array.from({ length: confettiCount }).map((_, i) => (
          <div
            key={i}
            className="absolute h-4 w-2"
            style={{
              left: `${seededRandom(i * 3 + 1) * 100}%`,
              top: `${-20 + seededRandom(i * 3 + 2) * 10}%`,
              backgroundColor: colors[i % colors.length],
              transform: `rotate(${seededRandom(i * 3 + 3) * 360}deg)`,
              animation: `fall ${2.5 + seededRandom(i * 7 + 1) * 2.5}s ${seededRandom(i * 7 + 2) * 2}s linear forwards`,
            }}
          />
        ))}
      </div>
    </>
  );
};

export interface BookingTicketProps extends React.HTMLAttributes<HTMLDivElement> {
  referenceCode: string;
  otp: string;
  serviceType: string;
  cityArea: string;
  preferredDate: string;
  customerName?: string;
}

export function BookingTicket({
  className,
  referenceCode,
  otp,
  serviceType,
  cityArea,
  preferredDate,
  customerName,
  ...props
}: BookingTicketProps) {
  const [showConfetti, setShowConfetti] = React.useState(false);

  React.useEffect(() => {
    const mountTimer = setTimeout(() => setShowConfetti(true), 100);
    const unmountTimer = setTimeout(() => setShowConfetti(false), 6000);
    return () => {
      clearTimeout(mountTimer);
      clearTimeout(unmountTimer);
    };
  }, []);

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${preferredDate}T00:00:00`));

  return (
    <>
      {showConfetti ? <ConfettiExplosion /> : null}
      <div
        id="booking-ticket"
        className={cn(
          "relative z-10 w-full max-w-sm rounded-2xl bg-card font-sans text-card-foreground shadow-lg print:shadow-none",
          "animate-in fade-in-0 zoom-in-95 duration-500",
          className,
        )}
        {...props}
      >
        <div className="absolute -left-4 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background" />
        <div className="absolute -right-4 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-background" />

        <div className="flex flex-col items-center p-8 text-center">
          <div className="animate-in zoom-in-50 rounded-full bg-primary/10 p-3 delay-300 duration-500">
            <CheckCircleIcon className="h-10 w-10 animate-in zoom-in-75 text-primary delay-500 duration-500" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold">
            {customerName ? `Thanks, ${customerName.split(" ")[0]}!` : "Thank you!"}
          </h1>
          <p className="mt-1 text-muted-foreground">
            Your service request has been received
          </p>
        </div>

        <div className="space-y-6 px-8 pb-8">
          <DashedLine />

          <div className="grid grid-cols-2 gap-4 text-left">
            <div>
              <p className="text-xs uppercase text-muted-foreground">Request ID</p>
              <p className="font-mono font-medium">{referenceCode}</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase text-muted-foreground">Service</p>
              <p className="font-semibold">{serviceType}</p>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase text-muted-foreground">City / area</p>
            <p className="font-medium">{cityArea}</p>
          </div>

          <div>
            <p className="text-xs uppercase text-muted-foreground">Preferred date</p>
            <p className="font-medium">{formattedDate}</p>
          </div>

          <div className="rounded-lg bg-muted/50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Completion OTP
            </p>
            <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.35em]">
              {otp}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Show this code to the service agent once your service is complete.
              It is only shown once.
            </p>
          </div>

          <DashedLine />

          <Barcode value={referenceCode} />
        </div>
      </div>
    </>
  );
}
