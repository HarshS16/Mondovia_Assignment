import { createHash, randomBytes } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Missing env files are fine; real environment variables take precedence.
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY).",
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const providers = [
  {
    name: "Aarav Home Services",
    phone: "+91 90000 00001",
    service_areas: ["Andheri", "Bandra", "Juhu"],
    languages: ["English", "Hindi"],
  },
  {
    name: "Meera QuickFix",
    phone: "+91 90000 00002",
    service_areas: ["Powai", "Vikhroli", "Ghatkopar"],
    languages: ["English", "Hindi"],
  },
  {
    name: "Kabir Property Care",
    phone: "+91 90000 00003",
    service_areas: ["Whitefield", "Indiranagar", "Koramangala"],
    languages: ["English"],
  },
  {
    name: "Nisha Local Helpers",
    phone: "+91 90000 00004",
    service_areas: ["Hinjewadi", "Baner", "Kothrud"],
    languages: ["English", "Hindi"],
  },
];

function futureDate(daysFromNow) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().slice(0, 10);
}

function referenceCode() {
  return randomBytes(3).toString("hex");
}

function otpHash(otp, code) {
  return createHash("sha256").update(`${otp}:${code}`).digest("hex");
}

async function upsertProviders() {
  for (const provider of providers) {
    const { error } = await supabase.from("providers").upsert(
      { ...provider, is_active: true },
      { onConflict: "name" },
    );
    if (error) throw error;
  }

  const { data, error } = await supabase.from("providers").select("id, name");
  if (error) throw error;
  return new Map(data.map((provider) => [provider.name, provider.id]));
}

async function seedRequests(providerIds) {
  const providerId = (name) => providerIds.get(name);
  const samples = [
    {
      customer_name: "Riya Sharma",
      phone: "+91 98765 43210",
      service_type: "Home Cleaning",
      city_area: "Andheri West",
      preferred_date: futureDate(2),
      language: "English",
      notes: "Two BHK, focus on kitchen and bathrooms.",
      statusSteps: [],
      provider: null,
      otp: "4826",
    },
    {
      customer_name: "Arjun Mehta",
      phone: "+91 98111 22233",
      service_type: "Plumbing",
      city_area: "Powai",
      preferred_date: futureDate(1),
      language: "Hindi",
      notes: "Kitchen sink is leaking.",
      statusSteps: ["contacted"],
      provider: null,
      otp: "9157",
    },
    {
      customer_name: "Sara Khan",
      phone: "+91 90000 11122",
      service_type: "AC Repair",
      city_area: "Indiranagar",
      preferred_date: futureDate(3),
      language: "English",
      notes: "AC not cooling properly.",
      statusSteps: ["contacted", "matched"],
      provider: providerId("Kabir Property Care"),
      otp: "2048",
    },
    {
      customer_name: "Dev Patel",
      phone: "+91 95555 66677",
      service_type: "Electrical",
      city_area: "Bandra East",
      preferred_date: futureDate(4),
      language: "English",
      notes: "Need help with switchboard inspection.",
      statusSteps: ["contacted", "matched", "closed"],
      provider: providerId("Aarav Home Services"),
      otp: "6673",
      verifyOtp: true,
    },
  ];

  for (const sample of samples) {
    const code = referenceCode();
    const { data: inserted, error: insertError } = await supabase
      .from("service_requests")
      .insert({
        reference_code: code,
        otp_hash: otpHash(sample.otp, code),
        customer_name: sample.customer_name,
        phone: sample.phone,
        service_type: sample.service_type,
        city_area: sample.city_area,
        preferred_date: sample.preferred_date,
        language: sample.language,
        notes: sample.notes,
      })
      .select("id")
      .single();

    if (insertError) throw insertError;

    if (sample.provider) {
      const { error: assignError } = await supabase
        .from("service_requests")
        .update({ assigned_provider_id: sample.provider })
        .eq("id", inserted.id);
      if (assignError) throw assignError;
    }

    if (sample.verifyOtp) {
      const { error: verifyError } = await supabase
        .from("service_requests")
        .update({ otp_verified_at: new Date().toISOString() })
        .eq("id", inserted.id);
      if (verifyError) throw verifyError;
    }

    for (const status of sample.statusSteps) {
      const { error: updateError } = await supabase
        .from("service_requests")
        .update({ status })
        .eq("id", inserted.id);
      if (updateError) throw updateError;
    }
  }
}

async function findAuthUserByEmail(email) {
  const normalized = email.toLowerCase();
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) throw error;
    const users = data.users ?? [];
    const match = users.find((user) => user.email?.toLowerCase() === normalized);
    if (match) return match;
    if (users.length < 1000) return null;
  }
  return null;
}

async function seedStaffUser() {
  const email = process.env.STAFF_EMAIL;
  const password = process.env.STAFF_PASSWORD;

  if (!email || !password) {
    console.log(
      "STAFF_EMAIL/STAFF_PASSWORD not set; skipping staff user creation. Add a staff profile manually or rerun with those variables.",
    );
    return;
  }

  let user = await findAuthUserByEmail(email);

  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: process.env.STAFF_NAME ?? "Staff User" },
    });
    if (error) throw error;
    user = data.user;
  } else {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
    });
    if (error) throw error;
  }

  const { error: profileError } = await supabase.from("staff_profiles").upsert(
    {
      user_id: user.id,
      email,
      role: "staff",
      is_active: true,
    },
    { onConflict: "user_id" },
  );

  if (profileError) throw profileError;
  console.log(`Staff user ready: ${email}`);
}

async function main() {
  const providerIds = await upsertProviders();
  console.log(`Seeded ${providerIds.size} providers.`);

  const { count, error: countError } = await supabase
    .from("service_requests")
    .select("id", { count: "exact", head: true });
  if (countError) throw countError;

  if ((count ?? 0) > 0) {
    console.log("Sample requests already exist; skipping request seed.");
  } else {
    await seedRequests(providerIds);
    console.log("Seeded sample service requests.");
    console.log(
      "Demo completion OTPs — Riya Sharma: 4826, Arjun Mehta: 9157, Sara Khan: 2048, Dev Patel: 6673",
    );
  }

  await seedStaffUser();
}

main().catch((error) => {
  console.error("Seed failed:", error.message ?? error);
  process.exit(1);
});
