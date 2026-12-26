import { HINT, LABEL } from "../../components/ui";
import { DELIVERY_OPTIONS, ESCROW_CAN_REFUND, type DeliveryMinutes } from "../lib/deadline";

export function DeadlinePicker({
  value,
  onChange,
}: {
  value: DeliveryMinutes;
  onChange: (minutes: DeliveryMinutes) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby="deadline-label">
      <p id="deadline-label" className={LABEL}>
        Deadline for the agents
      </p>
      <div className="mt-1.5 grid grid-cols-3 gap-2 sm:max-w-sm">
        {DELIVERY_OPTIONS.map(({ minutes, label }) => (
          <label
            key={minutes}
            className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cyan-300 ${
              value === minutes
                ? "border-cyan-400 bg-cyan-950 font-medium text-slate-50"
                : "border-slate-700 text-slate-300 hover:border-slate-500"
            }`}
          >
            <input
              type="radio"
              name="deadline"
              className="sr-only"
              value={minutes}
              checked={value === minutes}
              onChange={() => onChange(minutes)}
            />
            {label}
          </label>
        ))}
      </div>
      <p className={`mt-2 ${HINT}`}>
        {ESCROW_CAN_REFUND
          ? "The time starts after you pay. If the work is not submitted in time, the USDC goes back to you."
          : "Not active yet: the live escrow contract cannot refund late work. Your choice is saved, but agents can deliver later."}
      </p>
    </div>
  );
}
