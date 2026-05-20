const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const path = require('path');
const fs = require('fs');

// Fetch all uploaded knowledge documents
exports.getDocuments = async (req, res) => {
  try {
    const hotelId = req.user?.hotelId || 5;
    const docs = await prisma.knowledgeDocument.findMany({
      where: { hotelId }
    });
    res.json(docs);
  } catch (error) {
    console.error('Get Documents Error:', error);
    res.status(500).json({ message: 'Failed to fetch knowledge documents' });
  }
};

// Handle document upload and trigger vectorization
exports.uploadDocument = async (req, res) => {
  try {
    // In a real app, you would use multer to handle the file upload here.
    // For now, we simulate receiving a file and processing it for RAG.
    const hotelId = req.user?.hotelId || 5;
    const { filename, docType } = req.body; 

    // 1. Create DB record for the file
    const newDoc = await prisma.knowledgeDocument.create({
      data: {
        hotelId,
        filename: filename || 'Unknown_Document.pdf',
        fileUrl: `/uploads/${Date.now()}_${filename}`,
        docType: docType || 'SOP',
        isVectorized: false
      }
    });

    // 2. Simulate Background RAG Pipeline (Chunking -> Embedding -> Vector DB)
    // In a production app, you would send this to a queue (like BullMQ) or a Python microservice
    // which uses LangChain/LlamaIndex and OpenAI Embeddings to store vectors in Pinecone/pgvector.
    setTimeout(async () => {
      console.log(`[RAG Engine] Processing ${filename}... chunking text... generating embeddings...`);
      // Simulate successful vectorization
      await prisma.knowledgeDocument.update({
        where: { id: newDoc.id },
        data: {
          isVectorized: true,
          vectorCount: Math.floor(Math.random() * 50) + 10 // Mock number of embedded chunks
        }
      });
      console.log(`[RAG Engine] ${filename} vectorized successfully.`);
    }, 5000);

    res.status(201).json({ 
      message: 'Document uploaded and sent to RAG pipeline for processing', 
      document: newDoc 
    });
  } catch (error) {
    console.error('Upload Document Error:', error);
    res.status(500).json({ message: 'Failed to upload document' });
  }
};

// Simulate querying the RAG knowledge base
exports.queryKnowledge = async (req, res) => {
  try {
    const { query } = req.body;
    
    // In production:
    // 1. Embed the query string using OpenAI `text-embedding-ada-002`
    // 2. Perform similarity search (Cosine Similarity) in Pinecone/pgvector
    // 3. Return the top-k chunks of text

    // Mock response
    res.json({
      query,
      results: [
        {
          source: 'LateCheckoutPolicy.pdf',
          content: 'Gold members are entitled to a complimentary late checkout up to 2:00 PM subject to availability. Any checkout past 2:00 PM incurs a $35 surcharge.',
          confidence: 0.92
        }
      ]
    });
  } catch (error) {
    console.error('RAG Query Error:', error);
    res.status(500).json({ message: 'Failed to query knowledge base' });
  }
};
