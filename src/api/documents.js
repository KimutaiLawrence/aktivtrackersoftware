import api from './axios'

export const documentsAPI = {
  // Get all documents
  getDocuments(params = {}) {
    return api.get('/api/v1/documents/', { params })
  },

  // Upload document
  uploadDocument(file, data = {}) {
    const formData = new FormData()
    formData.append('file', file)

    // Append additional data if provided
    // The API takes the display name as "title"
    const fields = { ...data }
    if (fields.document_name && !fields.title) fields.title = fields.document_name
    delete fields.document_name
    Object.keys(fields).forEach(key => {
      if (fields[key] !== null && fields[key] !== undefined && fields[key] !== '') {
        formData.append(key, fields[key])
      }
    })

    return api.post('/api/v1/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },

  // Short-lived signed link to a private file
  getDownloadUrl(documentId) {
    return api.get(`/api/v1/documents/${documentId}/download`, { params: { redirect: false } })
  },

  // Get document by ID
  getDocument(documentId) {
    return api.get(`/api/v1/documents/${documentId}`)
  },

  // Update document
  updateDocument(documentId, data) {
    return api.put(`/api/v1/documents/${documentId}`, data)
  },

  // Delete document
  deleteDocument(documentId) {
    return api.delete(`/api/v1/documents/${documentId}`)
  },

  // Get document stats
  getDocumentStats() {
    return api.get('/api/v1/documents/stats/summary')
  },
}
