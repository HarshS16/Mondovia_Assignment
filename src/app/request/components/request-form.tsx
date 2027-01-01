"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  LANGUAGES,
  SERVICE_TYPES,
  requestFormDefaults,
  requestFormSchema,
  type RequestFormValues,
} from "@/lib/requests";
import { submitServiceRequest, type SubmitRequestState } from "../actions";
import { BookingTicket } from "./booking-ticket";

const inputClass =
  "mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200";
const labelClass = "block text-sm font-medium text-zinc-700";
const errorClass = "mt-1 text-sm text-red-600";

const isMoreThanOneYearAway = (dateValue: string) => {
  const selected = new Date(`${dateValue}T00:00:00`);
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() + 1);
  return selected > limit;
};

export function RequestForm() {
  const [result, setResult] = useState<SubmitRequestState>({ status: "idle" });
  const [submittedValues, setSubmittedValues] = useState<RequestFormValues | null>(null);
  const [pendingValues, setPendingValues] = useState<RequestFormValues | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: requestFormDefaults,
  });

  const submitValues = (values: RequestFormValues) => {
    setResult({ status: "idle" });
    startTransition(async () => {
      const nextResult = await submitServiceRequest(values);
      setResult(nextResult);
      if (nextResult.status === "success") {
        setSubmittedValues(values);
      }
    });
  };

  const onSubmit = (values: RequestFormValues) => {
    if (isMoreThanOneYearAway(values.preferredDate)) {
      setPendingValues(values);
      return;
    }
    submitValues(values);
  };

  const startAnotherRequest = () => {
    setResult({ status: "idle" });
    setSubmittedValues(null);
    reset(requestFormDefaults);
  };

  if (result.status === "success") {
    return (
      <div className="flex flex-col items-center gap-6">
        {result.referenceCode && result.otp && submittedValues ? (
          <BookingTicket
            referenceCode={result.referenceCode}
            otp={result.otp}
            serviceType={submittedValues.serviceType}
            cityArea={submittedValues.cityArea}
            preferredDate={submittedValues.preferredDate}
            customerName={submittedValues.name}
          />
        ) : (
          <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
            <h2 className="text-xl font-semibold">Request received</h2>
            <p className="mt-2">{result.message}</p>
          </div>
        )}
        {result.possibleDuplicate ? (
          <div className="w-full max-w-sm rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            We noticed a similar open request from this phone number for the same
            service in the last 7 days. If this was a mistake, no action is needed —
            otherwise our team will contact you about both.
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Print receipt (PDF)
          </button>
          <button
            type="button"
            onClick={startAnotherRequest}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Submit another request
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-8">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          Mondovia services
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">
          Submit a service request
        </h1>
        <p className="mt-3 text-zinc-600">
          Fill out the form below and our operations team will contact you to match
          your request with the right provider.
        </p>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        {...register("website")}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={labelClass}>
            Full name
          </label>
          <input id="name" type="text" className={inputClass} {...register("name")} />
          {errors.name ? <p className={errorClass}>{errors.name.message}</p> : null}
        </div>

        <div>
          <label htmlFor="phone" className={labelClass}>
            Phone number
          </label>
          <input id="phone" type="tel" className={inputClass} {...register("phone")} />
          {errors.phone ? <p className={errorClass}>{errors.phone.message}</p> : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="serviceType" className={labelClass}>
            Service type
          </label>
          <select id="serviceType" className={inputClass} {...register("serviceType")}>
            {SERVICE_TYPES.map((serviceType) => (
              <option key={serviceType} value={serviceType}>
                {serviceType}
              </option>
            ))}
          </select>
          {errors.serviceType ? <p className={errorClass}>{errors.serviceType.message}</p> : null}
        </div>

        <div>
          <label htmlFor="language" className={labelClass}>
            Preferred language
          </label>
          <select id="language" className={inputClass} {...register("language")}>
            {LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </select>
          {errors.language ? <p className={errorClass}>{errors.language.message}</p> : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="cityArea" className={labelClass}>
            City / area
          </label>
          <input id="cityArea" type="text" className={inputClass} {...register("cityArea")} />
          {errors.cityArea ? <p className={errorClass}>{errors.cityArea.message}</p> : null}
        </div>

        <div>
          <label htmlFor="preferredDate" className={labelClass}>
            Preferred date
          </label>
          <input id="preferredDate" type="date" className={inputClass} {...register("preferredDate")} />
          {errors.preferredDate ? <p className={errorClass}>{errors.preferredDate.message}</p> : null}
        </div>
      </div>

      <div>
        <label htmlFor="notes" className={labelClass}>
          Notes <span className="font-normal text-zinc-500">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={4}
          className={inputClass}
          {...register("notes")}
        />
        {errors.notes ? <p className={errorClass}>{errors.notes.message}</p> : null}
      </div>

      {result.status === "error" ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {result.message}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isPending || isSubmitting}
        className="rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending || isSubmitting ? "Submitting..." : "Submit request"}
      </button>
    </form>
      </section>

      {pendingValues ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-zinc-950">
              Date is more than a year away
            </h2>
            <p className="mt-2 text-sm text-zinc-600">
              You selected{" "}
              <span className="font-medium text-zinc-900">
                {new Date(`${pendingValues.preferredDate}T00:00:00`).toLocaleDateString(
                  undefined,
                  { year: "numeric", month: "long", day: "numeric" }
                )}
              </span>
              , which is more than one year from today. Are you sure you want to
              submit this request with that preferred date?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingValues(null)}
                className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => {
                  const values = pendingValues;
                  setPendingValues(null);
                  submitValues(values);
                }}
                className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
              >
                Yes, submit
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
