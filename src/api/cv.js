import api from './axios'

export const cvAPI = {
  // The user's structured CV profile
  getProfile() {
    return api.get('/api/v1/cv/profile')
  },

  saveProfile(profile) {
    return api.put('/api/v1/cv/profile', { profile })
  },

  // Tailor the profile to a job; returns { html, matched_keywords, filename }
  tailor(payload) {
    return api.post('/api/v1/cv/tailor', payload)
  },
}
