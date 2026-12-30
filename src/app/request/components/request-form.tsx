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

const inputClass =
  "mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200";
const labelClass = "block text-sm font-medium text-zinc-700";
const errorClass = "mt-1 text-sm text-red-600";

export function RequestForm() {
  const [result, setResult] = useState<SubmitRequestState>({ status: "idle" });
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

  const onSubmit = (values: RequestFormValues) => {
    setResult({ status: "idle" });
    startTransition(async () => {
      const nextResult = await submitServiceRequest(values);
      setResult(nextResult);
    });
  };

  const startAnotherRequest = () => {
    setResult({ status: "idle" });
    reset(requestFormDefaults);
  };

  if (result.status === "success") {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
        <h2 className="text-xl font-semibold">Request received</h2>
        <p className="mt-2">{result.message}</p>
        {result.referenceCode ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm">
              Your request ID is{" "}
              <code className="rounded bg-emerald-100 px-2 py-1 font-mono font-semibold">
                {result.referenceCode}
              </code>
            </p>
            {result.otp ? (
              <div className="rounded-md border border-emerald-300 bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-emerald-800">
                  Completion OTP
                </p>
                <p className="mt-1 font-mono text-3xl font-semibold tracking-[0.35em] text-zinc-950">
                  {result.otp}
                </p>
                <p className="mt-2 text-xs text-zinc-600">
                  Show this code to the service agent once your service is
                  complete. It is only shown once, so keep it safe.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          onClick={startAnotherRequest}
          className="mt-5 rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
        >
          Submit another request
        </button>
      </div>
    );
  }

  return (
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
  );
}
