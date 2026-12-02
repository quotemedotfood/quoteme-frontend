import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router';
import { ArrowLeft, ExternalLink, CheckCircle2, Loader2, Check } from 'lucide-react';
import {
  getAdminRestaurant,
  AdminRestaurantDetail,
  resendInvite,
  resendWelcome,
  getAdminRestaurantGroups,
  addRestaurantToGroup,
  removeRestaurantFromGroup,
  AdminRestaurantGroup,
  createAdminRestaurantContact,
  ensureRestaurantSignInAdmin,
  renameAdminRestaurant,
} from '../../services/adminApi';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../../components/ui/table';
import { stripSeedPrefix } from '../../utils/format';
import { ManageAdminDrawer } from './_manageAdminDrawer';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { PairmeSection } from './_pairmeSection';
import { LaunchChecklistSection } from './_launchChecklistSection';
import { MenuUploadSection } from './_menuUploadSection';
import { DinerBottlePhotosSection } from './_dinerBottlePhotos';
import { SendPairmeInfo } from './_sendPairmeInfo';
import { PairmeInfoSent } from './_pairmeInfoSent';
import { PairmeFlowCard } from '../../components/PairmeFlowCard';
import { handleImpersonate, handleImpersonateChef } from '../../utils/impersonate';
import { StripeCustomerLine } from '../../components/admin/StripeCustomerLine';

const CONTACT_ROLE_OPTIONS = [
  { value: 'chef', label: 'Chef' },
  { value: 'owner', label: 'Owner' },
  { value: 'manager', label: 'Manager' },
  { value: 'sous_chef', label: 'Sous Chef' },
  { value: 'other', label: 'Other' },
];

export function QMAdminRestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [restaurant, setRestaurant] = useState<AdminRestaurantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- reset / welcome button feedback ---
  const [resetStatus, setResetStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [welcomeStatus, setWelcomeStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [welcomeMsg, setWelcomeMsg] = useState<string | null>(null);

  // --- add-to-group ---
  const [groups, setGroups] = useState<AdminRestaurantGroup[] | null>(null);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [groupStatus, setGroupStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [groupMsg, setGroupMsg] = useState<string | null>(null);

  // --- 2a: link / create admin user ---
  const [manageAdminOpen, setManageAdminOpen] = useState(false);

  // Sign in as a contact (Moose, 2026-10-02: "i don't have an impersonate
  // button here"). Holds the user id being switched to.
  const [impersonating, setImpersonating] = useState<string | null>(null);
  const [impersonateError, setImpersonateError] = useState<string | null>(null);
  // Its own message, shown under the Admin user card, for Sign in as this restaurant.
  const [restaurantSignInError, setRestaurantSignInError] = useState<string | null>(null);

  // --- 2b: add contact ---
  const [addContactOpen, setAddContactOpen] = useState(false);
  // Bumped after each successful Send PairMe info so PairmeInfoSent re-reads.
  const [pairmeInfoSendsKey, setPairmeInfoSendsKey] = useState(0);
  const [contactFirstName, setContactFirstName] = useState('');
  const [contactLastName, setContactLastName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactRole, setContactRole] = useState('chef');
  const [contactIsPrimary, setContactIsPrimary] = useState(false);
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [contactError, setContactError] = useState<string | null>(null);
  // RENAME (Moose 11-12): inline Edit name on the title, same shape as the
  // editName control on the Restaurant Groups page. WRITER is the dedicated
  // PATCH /api/v1/admin/restaurants/:id/name; READER is this page's title.
  const [editingName, setEditingName] = useState(false);
  const [editName, setEditName] = useState('');
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    async function load() {
      const res = await getAdminRestaurant(id!);
      if (res.data) setRestaurant(res.data);
      else setError(res.error || 'Not found');
      setLoading(false);
    }
    load();

    // Fetch groups in parallel for the add-to-group control
    setGroupsLoading(true);
    getAdminRestaurantGroups().then((res) => {
      setGroups(res.data ?? []);
      setGroupsLoading(false);
    });
  }, [id]);

  if (loading) return <div className="p-10 text-gray-400">Loading...</div>;
  if (error) return <div className="p-10 text-red-500">{error}</div>;
  if (!restaurant) return null;

  const addressParts = [
    restaurant.address_line_1,
    restaurant.address_line_2,
    [restaurant.city, restaurant.state].filter(Boolean).join(', '),
    restaurant.zip,
  ].filter(Boolean);

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
      active: 'bg-green-100 text-green-700',
      draft: 'bg-yellow-100 text-yellow-700',
      sent: 'bg-blue-100 text-blue-700',
      accepted: 'bg-green-100 text-green-700',
      declined: 'bg-red-100 text-red-700',
    };
    return colors[status] || 'bg-gray-100 text-gray-600';
  };

  async function handlePasswordReset() {
    if (!restaurant?.restaurant_admin_id) return;
    setResetStatus('loading');
    setResetMsg(null);
    const res = await resendInvite(restaurant.restaurant_admin_id);
    if (res.error) {
      setResetStatus('error');
      setResetMsg(res.error);
    } else {
      setResetStatus('ok');
      setResetMsg(res.data?.message || 'Password reset sent.');
    }
  }

  async function handleResendWelcome() {
    if (!restaurant?.restaurant_admin_id) return;
    setWelcomeStatus('loading');
    setWelcomeMsg(null);
    const res = await resendWelcome(restaurant.restaurant_admin_id, restaurant.id);
    if (res.error) {
      setWelcomeStatus('error');
      setWelcomeMsg(res.error);
    } else {
      setWelcomeStatus('ok');
      setWelcomeMsg(`Welcome email sent to ${res.data?.sent_to ?? 'admin'}.`);
    }
  }

  async function handleAddToGroup() {
    if (!selectedGroupId || !restaurant) return;
    setGroupStatus('loading');
    setGroupMsg(null);
    const res = await addRestaurantToGroup(selectedGroupId, { restaurant_id: restaurant.id });
    if (res.error) {
      setGroupStatus('error');
      setGroupMsg(res.error);
    } else {
      setGroupStatus('ok');
      const gName = groups?.find((g) => g.id === selectedGroupId)?.name ?? selectedGroupId;
      setGroupMsg(`Added to "${gName}".`);
      // Refresh restaurant detail to reflect new group
      const refreshed = await getAdminRestaurant(restaurant.id);
      if (refreshed.data) setRestaurant(refreshed.data);
    }
  }

  // Takes this restaurant out of its group. If the group pays for PairMe,
  // this restaurant stops being covered by that payment.
  async function handleRemoveFromGroup() {
    const current = restaurant?.restaurant_group;
    if (!restaurant || !current) return;
    setGroupStatus('loading');
    setGroupMsg(null);
    const res = await removeRestaurantFromGroup(current.id, restaurant.id);
    if (res.error) {
      setGroupStatus('error');
      setGroupMsg(res.error);
    } else {
      setGroupStatus('ok');
      setGroupMsg(`Removed from "${current.name}".`);
      setSelectedGroupId('');
      const refreshed = await getAdminRestaurant(restaurant.id);
      if (refreshed.data) setRestaurant(refreshed.data);
    }
  }

  async function refreshRestaurant() {
    if (!id) return;
    const refreshed = await getAdminRestaurant(id);
    if (refreshed.data) setRestaurant(refreshed.data);
  }

  function resetContactForm() {
    setContactFirstName('');
    setContactLastName('');
    setContactPhone('');
    setContactEmail('');
    setContactRole('chef');
    setContactIsPrimary(false);
    setContactStatus('idle');
    setContactError(null);
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    setContactError(null);
    if (!restaurant) return;
    if (!contactFirstName.trim() || !contactLastName.trim()) {
      setContactError('First and last name are required.');
      return;
    }
    setContactStatus('loading');
    const res = await createAdminRestaurantContact(restaurant.id, {
      first_name: contactFirstName.trim(),
      last_name: contactLastName.trim(),
      phone: contactPhone.trim() || undefined,
      email: contactEmail.trim() || undefined,
      role: contactRole,
      is_primary: contactIsPrimary,
    });
    if (res.error) {
      setContactStatus('error');
      setContactError(res.error);
      return;
    }
    await refreshRestaurant();
    resetContactForm();
    setAddContactOpen(false);
  }

  function startEditName() {
    if (!restaurant) return;
    setEditName(restaurant.name);
    setNameError(null);
    setEditingName(true);
  }

  function cancelEditName() {
    setEditingName(false);
    setEditName('');
    setNameError(null);
  }

  async function saveEditName() {
    if (!restaurant || nameSaving) return;
    const trimmed = editName.trim();
    if (!trimmed) {
      setNameError('Name cannot be empty.');
      return;
    }
    setNameSaving(true);
    setNameError(null);
    const res = await renameAdminRestaurant(restaurant.id, trimmed);
    setNameSaving(false);
    if (res.error || !res.data) {
      setNameError(res.error || 'Could not save the name.');
      return;
    }
    const saved = res.data.name;
    setRestaurant((prev) => (prev ? { ...prev, name: saved } : prev));
    setEditingName(false);
  }

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <Link to="/qm-admin/restaurants" className="text-sm text-[#7FAEC2] hover:underline flex items-center gap-1 mb-4">
        <ArrowLeft size={14} /> Back to Restaurants
      </Link>

      {/* Header */}
      <div className="mb-8">
        {editingName ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Restaurant name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveEditName();
                if (e.key === 'Escape') cancelEditName();
              }}
              className="h-9 text-base max-w-md"
              autoFocus
            />
            <Button type="button" size="sm" onClick={saveEditName} disabled={nameSaving}>
              {nameSaving ? 'Saving...' : 'Save'}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={cancelEditName} disabled={nameSaving}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl font-bold text-[#2A2A2A]" style={{ fontFamily: "'Playfair Display', serif" }}>
              {restaurant.name}
            </h1>
            <button
              type="button"
              onClick={startEditName}
              className="text-sm text-[#7FAEC2] hover:underline"
            >
              Edit name
            </button>
          </div>
        )}
        <StripeCustomerLine accountType="restaurant" accountId={restaurant.id} value={restaurant.stripe_customer} />
        {nameError && (
          <p role="alert" className="text-sm text-red-600 mt-1">
            {nameError}
          </p>
        )}
        {/* Straight to the upload area: on a phone it sits below the fold. */}
        <a
          href="#menu-upload"
          data-testid="jump-to-upload"
          className="inline-flex items-center gap-1 mt-2 text-sm font-medium text-[#7a1f2b] underline"
        >
          Upload menu or wine list
        </a>
        <div className="flex flex-wrap items-center gap-3 text-sm text-[#4F4F4F] mt-1">
          {addressParts.length > 0 && <span>{addressParts.join(' ')}</span>}
          {restaurant.restaurant_group && (
            <span className="inline-block px-2 py-0.5 rounded text-xs bg-[#7FAEC2]/10 text-[#7FAEC2] font-medium">
              {restaurant.restaurant_group.name}
            </span>
          )}
          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${restaurant.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
            {restaurant.status}
          </span>
          {/* Address verified badge */}
          {restaurant.address_verified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-50 text-green-700 border border-green-200">
              <CheckCircle2 size={11} />
              Address verified
            </span>
          )}
        </div>
        {restaurant.phone && <p className="text-sm text-gray-500 mt-1">{restaurant.phone}</p>}
        {restaurant.website && (
          <a href={restaurant.website} target="_blank" rel="noopener noreferrer" className="text-sm text-[#7FAEC2] hover:underline mt-1 inline-block">
            {restaurant.website}
          </a>
        )}
        {/* Google profile link */}
        {restaurant.google_place_id && (
          <div className="mt-2">
            <a
              href={`https://www.google.com/maps/place/?q=place_id:${restaurant.google_place_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-[#7FAEC2] hover:underline"
            >
              <ExternalLink size={13} />
              View on Google
            </a>
          </div>
        )}
      </div>

      {/* PairMe link and QR, once the pairings are made. */}
      {restaurant.pairme_flow && <PairmeFlowCard flow={restaurant.pairme_flow} />}

      {/* ── Admin user section ─────────────────────────────────── */}
      {/* B-177: Always render this section so Reset Password / Resend Welcome
          are visible even when no admin user has been linked yet. Previously
          the whole block was gated on restaurant_admin_id presence, hiding
          the actions on restaurants where no user is linked. */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-[#2A2A2A] mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
          Admin user
        </h2>
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-0">
            {restaurant.restaurant_admin_id || restaurant.restaurant_admin_name ? (
              <>
                <p className="text-sm font-medium text-[#2A2A2A]">
                  {restaurant.restaurant_admin_name ?? '-'}
                </p>
                {restaurant.restaurant_admin_id && (
                  <p className="text-xs text-gray-400 mt-0.5">ID: {restaurant.restaurant_admin_id}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-gray-400">No admin user linked</p>
            )}
            {restaurant.restaurant_admin_placeholder && (
              <p className="text-xs text-gray-500 mt-0.5" data-testid="admin-placeholder-note">
                Blank sign-in account, not a person. Adding a real admin replaces it.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Buttons, only shown when a person is linked; the blank
                sign-in account has an undeliverable address. */}
            {restaurant.restaurant_admin_id && !restaurant.restaurant_admin_placeholder && (
              <>
                <button
                  type="button"
                  disabled={resetStatus === 'loading'}
                  onClick={handlePasswordReset}
                  className="px-3 py-1.5 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 text-[#2A2A2A] disabled:opacity-50 transition-colors"
                >
                  {resetStatus === 'loading' ? 'Sending…' : 'Send password reset'}
                </button>
                <button
                  type="button"
                  disabled={welcomeStatus === 'loading'}
                  onClick={handleResendWelcome}
                  className="px-3 py-1.5 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 text-[#2A2A2A] disabled:opacity-50 transition-colors"
                >
                  {welcomeStatus === 'loading' ? 'Sending…' : 'Resend welcome'}
                </button>
              </>
            )}
            {/* SIGN IN AS THE RESTAURANT'S ADMIN (Moose's walk, 2026-10-11:
                "impersonate, both the contact (me) or the admins"). Audited,
                through users#impersonate (restaurant_admin, QuoteMe #488). */}
            {restaurant.restaurant_admin_id && (
              <button
                type="button"
                data-testid="admin-sign-in"
                disabled={impersonating === restaurant.restaurant_admin_id}
                onClick={() => {
                  setImpersonateError(null);
                  handleImpersonate(restaurant.restaurant_admin_id!, restaurant.restaurant_admin_name || 'the restaurant admin', setImpersonating, setImpersonateError);
                }}
                aria-label={`Sign in as ${restaurant.restaurant_admin_name || 'the restaurant admin'}`}
                className="px-3 py-1.5 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 text-[#2A2A2A] disabled:opacity-50 transition-colors"
              >
                {impersonating === restaurant.restaurant_admin_id ? 'Switching...' : 'Sign in as admin'}
              </button>
            )}
            {/* SIGN IN AS THIS RESTAURANT with no admin yet (Moose, 2026-10-13:
                "i don't have to create an account in order to impersonate that
                restaurant"). Makes the blank restaurant admin on the spot
                (QuoteMe placeholder_admin, no email), then the same audited
                sign-in as above. */}
            {!restaurant.restaurant_admin_id && (
              <button
                type="button"
                data-testid="restaurant-sign-in"
                disabled={impersonating === 'placeholder'}
                onClick={async () => {
                  setRestaurantSignInError(null);
                  setImpersonating('placeholder');
                  const res = await ensureRestaurantSignInAdmin(restaurant.id);
                  const admin = res.data?.restaurant_admin;
                  if (!admin) {
                    setRestaurantSignInError(res.error || 'Could not make the sign-in account');
                    setImpersonating(null);
                    return;
                  }
                  handleImpersonate(admin.id, admin.name, setImpersonating, setRestaurantSignInError);
                }}
                className="px-3 py-1.5 rounded text-xs font-medium bg-gray-100 hover:bg-gray-200 text-[#2A2A2A] disabled:opacity-50 transition-colors"
              >
                {impersonating === 'placeholder' ? 'Switching...' : 'Sign in as this restaurant'}
              </button>
            )}
            {/* 2a: link an existing user by email, or create one, as the restaurant's admin */}
            <button
              type="button"
              onClick={() => setManageAdminOpen(true)}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#7FAEC2] hover:bg-[#6a9aae] text-white transition-colors"
            >
              {restaurant.restaurant_admin_id ? 'Manage Admin' : 'Add Admin'}
            </button>
          </div>
        </div>
        {restaurantSignInError && (
          <p className="mt-2 text-xs text-red-500" data-testid="restaurant-sign-in-error">{restaurantSignInError}</p>
        )}
        {/* Inline feedback */}
        {resetMsg && (
          <p className={`mt-2 text-xs ${resetStatus === 'error' ? 'text-red-500' : 'text-green-600'}`}>
            {resetMsg}
          </p>
        )}
        {welcomeMsg && (
          <p className={`mt-2 text-xs ${welcomeStatus === 'error' ? 'text-red-500' : 'text-green-600'}`}>
            {welcomeMsg}
          </p>
        )}
      </section>

      <LaunchChecklistSection restaurantId={restaurant.id} />

      <ManageAdminDrawer
        open={manageAdminOpen}
        restaurant={restaurant}
        onClose={() => setManageAdminOpen(false)}
        onAssigned={refreshRestaurant}
      />

      {/* ── Add to restaurant group ─────────────────────────────── */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-[#2A2A2A] mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
          Restaurant group
        </h2>
        <div className="bg-white border border-gray-200 rounded-xl px-5 py-4">
          {restaurant.restaurant_group ? (
            <p className="text-sm text-[#2A2A2A] mb-3">
              Currently in group:{' '}
              <span className="font-medium">{restaurant.restaurant_group.name}</span>
            </p>
          ) : (
            <p className="text-sm text-gray-400 mb-3">Not assigned to any group.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              disabled={groupsLoading || groupStatus === 'loading'}
              className="text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
            >
              <option value="">
                {groupsLoading ? 'Loading groups…' : '— Select a group —'}
              </option>
              {(groups ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedGroupId || groupStatus === 'loading'}
              onClick={handleAddToGroup}
              className="px-3 py-1.5 rounded text-xs font-medium bg-[#7FAEC2] hover:bg-[#6a9aae] text-white disabled:opacity-50 transition-colors"
            >
              {groupStatus === 'loading' ? 'Saving…' : restaurant.restaurant_group ? 'Change group' : 'Add to group'}
            </button>
            {restaurant.restaurant_group && (
              <button
                type="button"
                disabled={groupStatus === 'loading'}
                onClick={handleRemoveFromGroup}
                className="px-3 py-1.5 rounded text-xs font-medium border border-gray-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
              >
                Remove from group
              </button>
            )}
          </div>
          {groupMsg && (
            <p className={`mt-2 text-xs ${groupStatus === 'error' ? 'text-red-500' : 'text-green-600'}`}>
              {groupMsg}
            </p>
          )}
        </div>
      </section>

      <MenuUploadSection restaurantId={restaurant.id} restaurantName={restaurant.name} />

      {/* A diner's photos of the bottle list (Moose 11-12): only when there are any. */}
      <DinerBottlePhotosSection restaurantId={restaurant.id} />

      <PairmeSection restaurantId={restaurant.id} />

      {/* Contacts */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-[#2A2A2A]" style={{ fontFamily: "'Playfair Display', serif" }}>Contacts</h2>
          <button
            type="button"
            onClick={() => setAddContactOpen((v) => !v)}
            className="px-3 py-1.5 rounded text-xs font-medium bg-[#7FAEC2] hover:bg-[#6a9aae] text-white transition-colors"
          >
            {addContactOpen ? 'Cancel' : 'Add contact'}
          </button>
        </div>

        {/* SEND PAIRME INFO to one person the QM admin picks or types. */}
        <SendPairmeInfo
          restaurantId={restaurant.id}
          contacts={restaurant.contacts}
          onSent={() => setPairmeInfoSendsKey((k) => k + 1)}
        />
        {/* Who was sent PairMe info for this restaurant (pairme_info_sends). */}
        <PairmeInfoSent restaurantId={restaurant.id} refreshKey={pairmeInfoSendsKey} />

        {/* 2b: Add Chef to Contacts — NAME / PHONE / EMAIL / ROLE (default chef) + Primary */}
        {addContactOpen && (
          <form
            onSubmit={handleAddContact}
            className="bg-white border border-gray-200 rounded-xl px-5 py-4 mb-4 flex flex-col gap-3"
          >
            {contactError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {contactError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#4F4F4F] uppercase tracking-wide">
                  Name <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2 mt-1">
                  <input
                    value={contactFirstName}
                    onChange={(e) => setContactFirstName(e.target.value)}
                    placeholder="First name"
                    disabled={contactStatus === 'loading'}
                    className="w-1/2 text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
                  />
                  <input
                    value={contactLastName}
                    onChange={(e) => setContactLastName(e.target.value)}
                    placeholder="Last name"
                    disabled={contactStatus === 'loading'}
                    className="w-1/2 text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[#4F4F4F] uppercase tracking-wide">Role</label>
                <select
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  disabled={contactStatus === 'loading'}
                  className="mt-1 w-full text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
                >
                  {CONTACT_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#4F4F4F] uppercase tracking-wide">Phone</label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="(555) 000-0000"
                  disabled={contactStatus === 'loading'}
                  className="mt-1 w-full text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#4F4F4F] uppercase tracking-wide">Email</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="name@restaurant.com"
                  disabled={contactStatus === 'loading'}
                  className="mt-1 w-full text-sm border border-gray-200 rounded px-3 py-1.5 text-[#2A2A2A] bg-white focus:outline-none focus:ring-2 focus:ring-[#2A2A2A]/10 disabled:opacity-50"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#4F4F4F]">
              <input
                type="checkbox"
                checked={contactIsPrimary}
                onChange={(e) => setContactIsPrimary(e.target.checked)}
                disabled={contactStatus === 'loading'}
              />
              Primary contact
            </label>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={contactStatus === 'loading'}
                className="px-3 py-1.5 rounded text-xs font-medium bg-[#A5CFDD] hover:bg-[#7FAEC2] text-white disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {contactStatus === 'loading' ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Saving…
                  </>
                ) : (
                  <>
                    <Check size={14} /> Save contact
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {impersonateError ? <p className="text-sm text-red-500 mb-2" role="alert">{impersonateError}</p> : null}
        {restaurant.contacts.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">No contacts yet</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Primary</TableHead>
                  <TableHead className="text-right">Sign in</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {restaurant.contacts.map((c) => (
                  <TableRow key={c.id} className="hover:bg-gray-50">
                    <TableCell className="font-medium text-[#2A2A2A]">
                      {[c.first_name, c.last_name].filter(Boolean).join(' ') || '-'}
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">{c.email || '-'}</TableCell>
                    <TableCell className="text-sm text-gray-500">{c.phone || '-'}</TableCell>
                    <TableCell className="text-sm text-gray-500">{c.role || '-'}</TableCell>
                    <TableCell>
                      {c.is_primary && (
                        <span className="inline-block px-2 py-0.5 rounded text-xs bg-[#7FAEC2]/10 text-[#7FAEC2] font-medium">
                          Primary
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right" data-testid="contact-sign-in">
                      {(() => {
                        const u = c.user;
                        const who = [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'this contact';
                        if (!u) return <span className="text-xs text-gray-400">No account</span>;
                        const isChef = u.role === 'chef';
                        if (!isChef && !['rep', 'distributor_admin', 'restaurant_admin'].includes(u.role)) {
                          return <span className="text-xs text-gray-400">{u.role} account</span>;
                        }
                        // NO "has signed in" gate here any more (Moose's walk,
                        // 2026-10-11: "I need to be able to impersonate ...
                        // the contact (me)"). The server never required it;
                        // stepping in before a first sign-in is what lets an
                        // admin set an account up.
                        return (
                          <button
                            type="button"
                            disabled={impersonating === u.id}
                            onClick={() => {
                              setImpersonateError(null);
                              if (isChef) handleImpersonateChef(u.id, setImpersonating, setImpersonateError);
                              else handleImpersonate(u.id, who, setImpersonating, setImpersonateError);
                            }}
                            aria-label={`Sign in as ${who}`}
                            title={`Sign in as ${who}`}
                            className="text-xs font-medium text-[#7FAEC2] hover:text-[#6A9AB0] disabled:text-gray-300 disabled:cursor-not-allowed"
                          >
                            {impersonating === u.id ? 'Switching...' : 'Sign in as'}
                          </button>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Quote History */}
      <section>
        <h2 className="text-lg font-semibold text-[#2A2A2A] mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>Quote History</h2>
        {restaurant.recent_quotes.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">No quote history</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Label</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {restaurant.recent_quotes.map((q) => (
                  <TableRow key={q.id} className="hover:bg-gray-50">
                    <TableCell className="font-medium text-[#2A2A2A]">{stripSeedPrefix(q.working_label) || 'Untitled'}</TableCell>
                    <TableCell>
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${statusBadge(q.status)}`}>
                        {q.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">
                      {new Date(q.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
