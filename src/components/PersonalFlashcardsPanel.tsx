import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FlashcardView } from './FlashcardView';
import type { ExamRelevance } from '../types';

export function PersonalFlashcardsPanel() {
  const {
    currentUser,
    userFlashcardDecks,
    userFlashcards,
    saveUserFlashcardDeck,
    deleteUserFlashcardDeck,
    saveUserFlashcard,
    deleteUserFlashcard,
    notify,
  } = useApp();
  const decks = useMemo(
    () =>
      currentUser
        ? userFlashcardDecks.filter((deck) => deck.ownerId === currentUser.uid)
        : [],
    [currentUser, userFlashcardDecks]
  );
  const cards = useMemo(
    () =>
      currentUser
        ? userFlashcards.filter((card) => card.ownerId === currentUser.uid)
        : [],
    [currentUser, userFlashcards]
  );

  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [deckName, setDeckName] = useState('');
  const [editingDeckId, setEditingDeckId] = useState<string | undefined>();
  const [showCardForm, setShowCardForm] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | undefined>();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('');
  const [examRelevance, setExamRelevance] = useState<ExamRelevance>('Both');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!decks.some((deck) => deck.id === selectedDeckId)) {
      setSelectedDeckId(decks[0]?.id || '');
    }
  }, [decks, selectedDeckId]);

  const selectedDeck = decks.find((deck) => deck.id === selectedDeckId);
  const deckCards = cards.filter((card) => card.deckId === selectedDeckId);

  const resetCardForm = () => {
    setShowCardForm(false);
    setEditingCardId(undefined);
    setQuestion('');
    setAnswer('');
    setCategory('');
    setExamRelevance('Both');
  };

  const handleSaveDeck = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const id = await saveUserFlashcardDeck(deckName, editingDeckId);
      setSelectedDeckId(id);
      setDeckName('');
      setEditingDeckId(undefined);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not save this deck.', 'error');
    }
  };

  const handleDeleteDeck = async () => {
    if (!selectedDeck) return;
    if (!window.confirm(`Delete "${selectedDeck.name}" and all its flashcards?`)) return;
    try {
      await deleteUserFlashcardDeck(selectedDeck.id);
      setSelectedDeckId('');
      if (editingDeckId === selectedDeck.id) {
        setEditingDeckId(undefined);
        setDeckName('');
      }
      resetCardForm();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not delete this deck.', 'error');
    }
  };

  const handleSaveCard = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveUserFlashcard(
        { deckId: selectedDeckId, question, answer, category, examRelevance },
        editingCardId
      );
      resetCardForm();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not save this flashcard.', 'error');
    }
  };

  const startEditingCard = (cardId: string) => {
    const card = cards.find((item) => item.id === cardId);
    if (!card) return;
    setEditingCardId(card.id);
    setQuestion(card.question);
    setAnswer(card.answer);
    setCategory(card.category);
    setExamRelevance(card.examRelevance);
    setShowCardForm(true);
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!window.confirm('Delete this flashcard?')) return;
    try {
      await deleteUserFlashcard(cardId);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not delete this flashcard.', 'error');
    }
  };

  if (!currentUser) {
    return (
      <div className="ab-card space-y-3 p-10 text-center">
        <Layers className="mx-auto h-8 w-8 text-navy-700 dark:text-sky-400" />
        <h2 className="font-serif text-xl font-bold text-slate-900 dark:text-white">
          Your Private Flashcards
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Sign in to create your own cards and organize them into private decks.
        </p>
        <Link
          to="/auth"
          className="inline-flex rounded-lg bg-navy-900 px-5 py-2 text-xs font-semibold text-white hover:bg-navy-700"
        >
          Login / Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="ab-card space-y-4 p-5">
        <div>
          <h2 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
            Your Private Decks
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Your decks and cards are visible only to your account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {decks.map((deck) => (
            <button
              key={deck.id}
              type="button"
              onClick={() => {
                setSelectedDeckId(deck.id);
                resetCardForm();
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                selectedDeckId === deck.id
                  ? 'bg-navy-900 text-white dark:bg-navy-600'
                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {deck.name} <span className="opacity-70">({cards.filter((card) => card.deckId === deck.id).length})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDeck && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingDeckId(selectedDeck.id);
                  setDeckName(selectedDeck.name);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                <Pencil className="h-3.5 w-3.5" /> Rename Deck
              </button>
              <button
                type="button"
                onClick={handleDeleteDeck}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Deck
              </button>
            </>
          )}

          <form onSubmit={handleSaveDeck} className="flex min-w-[250px] flex-1 gap-2">
            <input
              value={deckName}
              onChange={(event) => setDeckName(event.target.value)}
              maxLength={60}
              placeholder="Name a new deck"
              aria-label="Deck name"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              required
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-navy-600"
            >
              {editingDeckId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {editingDeckId ? 'Save Name' : 'Create Deck'}
            </button>
            {editingDeckId && (
              <button
                type="button"
                onClick={() => {
                  setEditingDeckId(undefined);
                  setDeckName('');
                }}
                aria-label="Cancel renaming deck"
                className="rounded-lg border border-slate-200 px-2 text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </form>
        </div>
      </section>

      {selectedDeck ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-lg font-bold text-slate-900 dark:text-white">
                {selectedDeck.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {deckCards.length} {deckCards.length === 1 ? 'card' : 'cards'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showCardForm && !editingCardId) {
                  resetCardForm();
                  return;
                }
                setEditingCardId(undefined);
                setQuestion('');
                setAnswer('');
                setCategory('');
                setExamRelevance('Both');
                setShowCardForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-navy-600"
            >
              <Plus className="h-3.5 w-3.5" /> Create Flashcard
            </button>
          </div>

          {showCardForm && (
            <form onSubmit={handleSaveCard} className="ab-card grid gap-3 p-5">
              <h4 className="font-semibold text-slate-900 dark:text-white">
                {editingCardId ? 'Edit flashcard' : 'New flashcard'}
              </h4>
              <label className="grid gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Question
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  maxLength={500}
                  rows={2}
                  required
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                Answer
                <textarea
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  required
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                  <input
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    maxLength={80}
                    required
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
                <label className="grid gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Exam relevance
                  <select
                    value={examRelevance}
                    onChange={(event) => setExamRelevance(event.target.value as ExamRelevance)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="Both">AFCAT &amp; CDS</option>
                    <option value="AFCAT">AFCAT</option>
                    <option value="CDS">CDS</option>
                  </select>
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-navy-600"
                >
                  <Save className="h-3.5 w-3.5" /> {editingCardId ? 'Save Changes' : 'Save Card'}
                </button>
                <button
                  type="button"
                  onClick={resetCardForm}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {deckCards.length === 0 ? (
            <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
              This deck is empty. Create a flashcard to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {deckCards.map((card) => (
                <div key={card.id} className="ab-card space-y-3 p-3">
                  <FlashcardView
                    card={card}
                    compact
                    flipped={Boolean(flippedIds[card.id])}
                    onFlip={() =>
                      setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => startEditingCard(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="ab-card p-10 text-center text-sm text-slate-600 dark:text-slate-300">
          Create a deck above, then add your first flashcard.
        </div>
      )}
    </div>
  );
}
