import { useState, useEffect } from 'react';

export function useHistory() {
  const [debates, setDebates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDebate, setSelectedDebate] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  async function fetchDebates() {
    setLoading(true);
    try {
      const res = await fetch('http://localhost:3001/api/debates');
      const data = await res.json();
      setDebates(data.debates || []);
    } catch {
      setDebates([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadDebate(id) {
    setLoadingDetail(true);
    try {
      const res = await fetch(`http://localhost:3001/api/debates/${id}`);
      const data = await res.json();
      setSelectedDebate(data);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function removeDebate(id) {
    await fetch(`http://localhost:3001/api/debates/${id}`, { method: 'DELETE' });
    setDebates((prev) => prev.filter((d) => d.id !== id));
    if (selectedDebate?.debate?.id === id) setSelectedDebate(null);
  }

  useEffect(() => { fetchDebates(); }, []);

  return { debates, loading, selectedDebate, loadingDetail, fetchDebates, loadDebate, removeDebate, setSelectedDebate };
}
