const db = require('../config/db');

exports.getDocuments = (req, res) => {
    db.query(`
        SELECT d.*, u.username 
        FROM documents d
        JOIN users u ON d.owner_id = u.id
        ORDER BY d.created_at DESC
    `, (err, results) => {
        if (err) return res.status(500).json(err);
        res.json(results);
    });
};

exports.uploadDocument = (req, res) => {
    const { title, owner_id } = req.body;
    const filename = req.file.filename;

    db.query(
        "INSERT INTO documents (title, filename, owner_id) VALUES (?, ?, ?)",
        [title, filename, owner_id],
        (err, result) => {
            if (err) return res.status(500).json(err);

            db.query(
                "INSERT INTO audit_logs (document_id, action, description, actor) VALUES (?, ?, ?, ?)",
                [result.insertId, "UPLOADED", "Initial upload", "User"],
                () => {}
            );

            res.json({ message: "Uploaded successfully" });
        }
    );
};

exports.updateStatus = (req, res) => {
    const { status, reason, actor } = req.body;

    db.query(
        "UPDATE documents SET status=?, rejection_reason=? WHERE id=?",
        [status, reason || null, req.params.id],
        (err) => {
            if (err) return res.status(500).json(err);

            db.query(
                "INSERT INTO audit_logs (document_id, action, description, actor) VALUES (?, ?, ?, ?)",
                [req.params.id, status.toUpperCase(), reason || "Approved", actor],
                () => {}
            );

            res.json({ message: "Updated" });
        }
    );
};
