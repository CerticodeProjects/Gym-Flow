import React, { useState } from 'react';
import { adminStorage, type ContactMessage } from '../services/adminStorage';
import { EditableText } from '../cms/EditableText';
import { useCms } from '../cms/CmsContext';
import MarketingButton from './ui/MarketingButton';
import './ContactSection.css';
import {
  Mail,
  Send,
  CheckCircle2,
  ShieldCheck,
  Clock
} from './ui/icons';

export const ContactSection: React.FC = () => {
  const { isEditorMode } = useCms();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<ContactMessage['category']>('General');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      adminStorage.addContactMessage({
        name: name.trim(),
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
      });

      setIsSubmitting(false);
      setIsSuccess(true);
      setName('');
      setEmail('');
      setCategory('General');
      setSubject('');
      setMessage('');
    }, 400);
  };

  return (
    <section className="contact-section" id="contact" data-cms-section="contact">
      {/* Background radial aura */}
      <div className="contact-aura-glow" aria-hidden="true" />

      <div className="contact-container">
        {/* ── Left Column: Contact Philosophy & Direct Channels ── */}
        <div className="contact-info-col">
          <h2 className="contact-headline">
            <EditableText
              id="contact.headline.line1"
              label="Contact Headline Line 1"
              section="contact"
              as="span"
              defaultText="Let’s Talk Hypertrophy,"
              multiline={false}
            />
            <br />
            <EditableText
              id="contact.headline.line2"
              label="Contact Headline Line 2"
              section="contact"
              as="span"
              className="contact-gradient-text"
              defaultText="APIs & Partnerships."
              multiline={false}
            />
          </h2>

          <EditableText
            id="contact.desc"
            label="Contact Description"
            section="contact"
            as="p"
            className="contact-desc"
            defaultText="Whether you run a strength gym wanting enterprise coach licenses, have a biomechanical feature suggestion, or need technical support with your 1RM algorithm, our team is here."
          />

          <div className="contact-perks-list">
            <div className="contact-perk-item">
              <div className="contact-perk-icon-wrap">
                <Clock size={16} />
              </div>
              <div className="contact-perk-text">
                <strong>
                  <EditableText
                    id="contact.perk1.title"
                    label="Contact Perk 1 Title"
                    section="contact"
                    as="span"
                    defaultText="Guaranteed Response in < 2 Hours"
                    multiline={false}
                  />
                </strong>
                <EditableText
                  id="contact.perk1.desc"
                  label="Contact Perk 1 Detail"
                  section="contact"
                  as="p"
                  defaultText="Monitored continuously by our engineering & coach dispatch."
                />
              </div>
            </div>

            <div className="contact-perk-item">
              <div className="contact-perk-icon-wrap">
                <ShieldCheck size={16} />
              </div>
              <div className="contact-perk-text">
                <strong>
                  <EditableText
                    id="contact.perk2.title"
                    label="Contact Perk 2 Title"
                    section="contact"
                    as="span"
                    defaultText="Direct Admin Ingestion"
                    multiline={false}
                  />
                </strong>
                <EditableText
                  id="contact.perk2.desc"
                  label="Contact Perk 2 Detail"
                  section="contact"
                  as="p"
                  defaultText="Messages push directly into the GymFlow administrative console."
                />
              </div>
            </div>

            <div className="contact-perk-item">
              <div className="contact-perk-icon-wrap">
                <Mail size={16} />
              </div>
              <div className="contact-perk-text">
                <strong>
                  <EditableText
                    id="contact.perk3.title"
                    label="Contact Perk 3 Title"
                    section="contact"
                    as="span"
                    defaultText="Direct Email Channel"
                    multiline={false}
                  />
                </strong>
                <p>
                  <a
                    href={isEditorMode ? undefined : 'mailto:support@gymflow.com'}
                    onClick={isEditorMode ? (e) => e.preventDefault() : undefined}
                    className="contact-direct-link cursor-target"
                    data-cursor-label="Email"
                  >
                    <EditableText
                      id="contact.email"
                      label="Support Email Address"
                      section="contact"
                      as="span"
                      defaultText="support@gymflow.com"
                      multiline={false}
                    />
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Right Column: Interactive Contact Form ── */}
        <div className="contact-form-col">
          <div className="contact-card">
            {isSuccess ? (
              <div className="contact-success-state">
                <div className="success-icon-ring">
                  <CheckCircle2 size={36} className="text-emerald-400" />
                </div>
                <h3>Message Received!</h3>
                <p>
                  Thank you! Your inquiry has been routed to our admin console. A coaching or
                  engineering specialist will respond to you shortly via email.
                </p>
                <button
                  type="button"
                  className="contact-submit-btn cursor-target"
                  data-cursor-label="Reset"
                  onClick={() => setIsSuccess(false)}
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="contact-form-inner">
                <div className="form-row">
                  <div className="form-group flex-1">
                    <label htmlFor="contact-name" className="contact-label">
                      Your Name
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      placeholder="e.g. Marcus Vance"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="contact-input cursor-target"
                    />
                  </div>

                  <div className="form-group flex-1">
                    <label htmlFor="contact-email" className="contact-label">
                      Email Address
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="contact-input cursor-target"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group flex-1">
                    <label htmlFor="contact-category" className="contact-label">
                      Inquiry Category
                    </label>
                    <select
                      id="contact-category"
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as ContactMessage['category'])
                      }
                      className="contact-input contact-select cursor-target"
                    >
                      <option value="General">General Inquiry</option>
                      <option value="Enterprise">Enterprise Gym Licensing</option>
                      <option value="Feature Request">Feature Suggestion</option>
                      <option value="Support">Technical Support</option>
                      <option value="Bug Report">Bug Report</option>
                    </select>
                  </div>

                  <div className="form-group flex-1">
                    <label htmlFor="contact-subject" className="contact-label">
                      Subject
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      required
                      placeholder="e.g. Question on 1RM calculations"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="contact-input cursor-target"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="contact-message" className="contact-label">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    required
                    placeholder="Tell us about your gym facility, routine setup, or feedback..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="contact-textarea cursor-target"
                  />
                </div>

                <MarketingButton
                  type="submit"
                  size="md"
                  data-cursor-label="Send"
                  disabled={isSubmitting}
                  style={{ width: '100%' }}
                >
                  {isSubmitting ? (
                    <span>Submitting Message...</span>
                  ) : (
                    <>
                      <Send size={16} />
                      <EditableText
                        id="contact.submitBtn"
                        label="Contact Submit Button"
                        section="contact"
                        as="span"
                        defaultText="Send Inbound Inquiry"
                        multiline={false}
                      />
                    </>
                  )}
                </MarketingButton>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;
