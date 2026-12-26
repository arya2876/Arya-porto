import { lazy, Suspense, useRef, useState } from 'react';
import { FaEnvelope, FaMapMarkerAlt, FaPaperPlane, FaPhone } from 'react-icons/fa';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { playSound } from '../../lib/sound';
import { useTone } from '../../lib/tone';
import { useInViewOnce } from '../../hooks/useInViewOnce';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import CatPawButton from '../ui/CatPawButton';
import ErrorBoundary from '../ui/ErrorBoundary';
import Magnetic from '../fx/Magnetic';
import RollText from '../fx/RollText';
import Typed from '../fx/Typed';
import Wipe from '../fx/Wipe';
import './Contact.css';

// Three.js + fisika lanyard berat: baru diunduh saat section ini mendekat.
const Lanyard = lazy(() => import('../ui/Lanyard'));

const EMPTY_FORM = {
  name: '',
  email: '',
  projectType: '',
  subject: '',
  message: '',
  website: '', // honeypot anti-bot, tidak pernah tampil ke user
};

const PROJECT_TYPES = [
  ['web-development', 'Web Development'],
  ['ui-ux-design', 'UI/UX Design'],
  ['mobile-responsive', 'Mobile'],
  ['consultation', 'Consultation'],
  ['other', 'Other'],
];

const validate = (form) => {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  if (!form.email.trim()) errors.email = 'Email is required';
  else if (!/\S+@\S+\.\S+/.test(form.email)) errors.email = 'Email is invalid';
  if (!form.projectType) errors.projectType = 'Please select a project type';
  if (!form.subject.trim()) errors.subject = 'Subject is required';
  if (!form.message.trim()) errors.message = 'Message is required';
  else if (form.message.trim().length < 10) errors.message = 'Message must be at least 10 characters';
  return errors;
};

const Field = ({ name, label, error, as: Control = 'input', children, ...rest }) => (
  <div className={`field ${error ? 'has-error' : ''} ${Control === 'input' ? '' : `field--${Control}`}`}>
    <label htmlFor={name} className="label">
      {label}
    </label>
    <Control id={name} name={name} aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} {...rest}>
      {children}
    </Control>
    <span className="field-line" />
    {error && (
      <p id={`${name}-error`} className="field-error">
        {error}
      </p>
    )}
  </div>
);

/**
 * Contact: form + lanyard. Email, telepon, dan lokasi dari Supabase (personal_info).
 */
const Contact = () => {
  const ref = useRef(null);
  const lanyardRef = useRef(null);
  const { personalInfo } = usePortfolioContext();
  const nearLanyard = useInViewOnce(lanyardRef, '1500px 0px');
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  useTone(ref, 'base');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const found = validate(form);
    setErrors(found);
    const [firstError] = Object.keys(found);
    if (firstError) {
      toast.error('Please fix the errors in the form');
      e.currentTarget.elements[firstError].focus();
      return;
    }

    setIsSubmitting(true);
    try {
      // Simpan ke Supabase (tabel contact_messages) lewat serverless API —
      // validasi + honeypot + rate limit dilakukan di server (api/contact.js).
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to send message');

      toast.success("Message sent successfully! I'll get back to you soon.");
      playSound('success');
      setForm(EMPTY_FORM);
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Failed to send message. Please try again or contact me directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name) => ({ name, value: form[name], onChange: handleChange, error: errors[name] });

  const details = [
    personalInfo.email && { icon: FaEnvelope, text: personalInfo.email, href: `mailto:${personalInfo.email}` },
    personalInfo.phone && { icon: FaPhone, text: personalInfo.phone, href: `tel:${personalInfo.phone.replace(/[^\d+]/g, '')}` },
    personalInfo.location && { icon: FaMapMarkerAlt, text: personalInfo.location },
  ].filter(Boolean);

  return (
    <div ref={ref} className="contact shell">
      <div className="contact-info">
        <Wipe as="h2" className="impact" text={'Get in\n*touch*'} />
        <Typed className="lead" text="Have a project in mind? Let's work together to bring your ideas to life." />
        <ul className="contact-details">
          {details.map(({ icon: Icon, text, href }) => {
            const content = (
              <>
                <Icon className="w-4 h-4" />
                {href ? <RollText>{text}</RollText> : <span>{text}</span>}
              </>
            );
            return <li key={text}>{href ? <a href={href}>{content}</a> : <span>{content}</span>}</li>;
          })}
        </ul>
        <div ref={lanyardRef} className="contact-lanyard">
          <ErrorBoundary>
            <Suspense fallback={null}>{nearLanyard && <Lanyard fov={15} />}</Suspense>
          </ErrorBoundary>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="contact-form" noValidate>
        {/* Honeypot anti-bot: tersembunyi dari manusia, diisi bot */}
        <input
          type="text"
          name="website"
          value={form.website}
          onChange={handleChange}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          style={{ position: 'absolute', left: '-9999px', height: 0, width: 0, opacity: 0 }}
        />
        <Field label="Name" type="text" autoComplete="name" placeholder="Your name" {...field('name')} />
        <Field label="Email" type="email" autoComplete="email" placeholder="your.email@example.com" {...field('email')} />
        <Field as="select" label="Project type" {...field('projectType')}>
          <option value="">Select project type</option>
          {PROJECT_TYPES.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Field>
        <Field label="Subject" type="text" placeholder="What is this about?" {...field('subject')} />
        <Field as="textarea" label="Message" rows={5} placeholder="Tell me about your project..." {...field('message')} />
        <Magnetic pull={0.12}>
          <CatPawButton type="submit" className="race-btn contact-submit" icon={isSubmitting ? undefined : FaPaperPlane} disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send message'}
          </CatPawButton>
        </Magnetic>
      </form>

      <ToastContainer position="top-right" autoClose={3000} hideProgressBar={false} closeOnClick pauseOnHover draggable theme="colored" />
    </div>
  );
};

export default Contact;
