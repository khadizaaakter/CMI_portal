/* =====================================================================
   CMI - AI Chatbot database setup
   Server:   192.168.100.62
   Database: CMI
   Run in SQL Server Management Studio with an account that is allowed
   to create tables (the application login CMICMI is not).

   What it does
     1. Creates 6 new tables, all named chatbot_...
     2. Adds 2 permissions (chatbot-view, chatbot-admin) and gives both
        to the existing "Admin" role
     3. Records the change in Laravel's "migrations" table

   No existing table is altered and no existing data is changed or deleted.
   It all runs in one transaction: if any step fails, everything is undone.
   If the chatbot tables already exist, it stops without changing anything.
   ===================================================================== */

USE [CMI];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM sys.tables
               WHERE schema_id = SCHEMA_ID(N'dbo')
                 AND name IN (N'chatbot_settings', N'chatbot_documents', N'chatbot_chunks',
                              N'chatbot_sessions', N'chatbot_messages', N'chatbot_answer_cache'))
        THROW 50001, 'Chatbot tables already exist. Nothing was changed.', 1;

    IF NOT EXISTS (SELECT 1 FROM [dbo].[roles] WHERE [name] = N'Admin' AND [guard_name] = N'web')
        THROW 50002, 'The Admin role was not found. Nothing was changed.', 1;

    /* ---------- 1. Tables ---------- */

    -- Chatbot settings (the OpenAI key is stored encrypted)
    CREATE TABLE [dbo].[chatbot_settings] (
        [name]  NVARCHAR(60)  NOT NULL,
        [value] NVARCHAR(MAX) NULL,
        CONSTRAINT [chatbot_settings_name_primary] PRIMARY KEY ([name])
    );

    -- One row per study file the chatbot knows about
    CREATE TABLE [dbo].[chatbot_documents] (
        [id]              BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [study_id]        BIGINT        NOT NULL,
        [attachment_type] NVARCHAR(20)  NOT NULL,
        [attachment_id]   BIGINT        NOT NULL,
        [file_name]       NVARCHAR(500) NOT NULL,
        [status]          NVARCHAR(20)  NOT NULL DEFAULT N'new',
        [queued]          NVARCHAR(10)  NULL,
        [chunk_count]     INT           NOT NULL DEFAULT 0,
        [error]           NVARCHAR(500) NULL,
        [created_at]      DATETIME      NULL,
        [updated_at]      DATETIME      NULL
    );
    CREATE UNIQUE INDEX [chatbot_documents_attachment_type_attachment_id_unique]
        ON [dbo].[chatbot_documents] ([attachment_type], [attachment_id]);
    CREATE INDEX [chatbot_documents_study_id_index] ON [dbo].[chatbot_documents] ([study_id]);
    CREATE INDEX [chatbot_documents_queued_index]   ON [dbo].[chatbot_documents] ([queued]);

    -- Searchable pieces of text taken from those files
    CREATE TABLE [dbo].[chatbot_chunks] (
        [id]              BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [document_id]     BIGINT        NOT NULL,
        [study_id]        BIGINT        NOT NULL,
        [attachment_type] NVARCHAR(20)  NOT NULL,
        [attachment_id]   BIGINT        NOT NULL,
        [position]        INT           NOT NULL,
        [content]         NVARCHAR(MAX) NOT NULL,
        [embed_signature] NVARCHAR(120) NOT NULL,
        [embedding]       NVARCHAR(MAX) NOT NULL,
        CONSTRAINT [chatbot_chunks_document_id_foreign] FOREIGN KEY ([document_id])
            REFERENCES [dbo].[chatbot_documents] ([id]) ON DELETE CASCADE
    );
    CREATE INDEX [chatbot_chunks_study_id_index]        ON [dbo].[chatbot_chunks] ([study_id]);
    CREATE INDEX [chatbot_chunks_embed_signature_index] ON [dbo].[chatbot_chunks] ([embed_signature]);

    -- Conversations
    CREATE TABLE [dbo].[chatbot_sessions] (
        [id]            UNIQUEIDENTIFIER NOT NULL,
        [user_id]       BIGINT           NOT NULL,
        [preview]       NVARCHAR(200)    NOT NULL DEFAULT N'',
        [message_count] INT              NOT NULL DEFAULT 0,
        [created_at]    DATETIME         NULL,
        [updated_at]    DATETIME         NULL,
        CONSTRAINT [chatbot_sessions_id_primary] PRIMARY KEY ([id])
    );
    CREATE INDEX [chatbot_sessions_user_id_index]    ON [dbo].[chatbot_sessions] ([user_id]);
    CREATE INDEX [chatbot_sessions_updated_at_index] ON [dbo].[chatbot_sessions] ([updated_at]);

    -- Questions, answers and ratings
    CREATE TABLE [dbo].[chatbot_messages] (
        [id]             BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [session_id]     UNIQUEIDENTIFIER NOT NULL,
        [role]           NVARCHAR(12)     NOT NULL,
        [content]        NVARCHAR(MAX)    NOT NULL,
        [sources]        NVARCHAR(MAX)    NULL,
        [related]        NVARCHAR(MAX)    NULL,
        [rating]         TINYINT          NULL,
        [rating_comment] NVARCHAR(1000)   NULL,
        [rated_at]       DATETIME         NULL,
        [created_at]     DATETIME         NULL,
        [updated_at]     DATETIME         NULL,
        CONSTRAINT [chatbot_messages_session_id_foreign] FOREIGN KEY ([session_id])
            REFERENCES [dbo].[chatbot_sessions] ([id]) ON DELETE CASCADE
    );

    -- Saved answers to repeated questions
    CREATE TABLE [dbo].[chatbot_answer_cache] (
        [cache_key]  NVARCHAR(64)  NOT NULL,
        [payload]    NVARCHAR(MAX) NOT NULL,
        [hits]       INT           NOT NULL DEFAULT 0,
        [expires_at] DATETIME      NOT NULL,
        CONSTRAINT [chatbot_answer_cache_cache_key_primary] PRIMARY KEY ([cache_key])
    );
    CREATE INDEX [chatbot_answer_cache_expires_at_index] ON [dbo].[chatbot_answer_cache] ([expires_at]);

    /* ---------- 2. Permissions, given to the Admin role ---------- */

    INSERT INTO [dbo].[permissions] ([name], [guard_name], [created_at], [updated_at])
    SELECT v.[name], N'web', GETUTCDATE(), GETUTCDATE()
    FROM (VALUES (N'chatbot-view'), (N'chatbot-admin')) AS v ([name])
    WHERE NOT EXISTS (SELECT 1 FROM [dbo].[permissions] p
                      WHERE p.[name] = v.[name] AND p.[guard_name] = N'web');

    INSERT INTO [dbo].[role_has_permissions] ([permission_id], [role_id])
    SELECT p.[id], r.[id]
    FROM [dbo].[permissions] p
    CROSS JOIN [dbo].[roles] r
    WHERE p.[name] IN (N'chatbot-view', N'chatbot-admin') AND p.[guard_name] = N'web'
      AND r.[name] = N'Admin' AND r.[guard_name] = N'web'
      AND NOT EXISTS (SELECT 1 FROM [dbo].[role_has_permissions] x
                      WHERE x.[permission_id] = p.[id] AND x.[role_id] = r.[id]);

    -- Clear the application's temporary copy of the permission list; it is rebuilt automatically
    DELETE FROM [dbo].[cache] WHERE [key] = N'spatie.permission.cache';

    /* ---------- 3. Tell Laravel this change is done ---------- */

    INSERT INTO [dbo].[migrations] ([migration], [batch])
    SELECT N'2026_12_23_000001_create_chatbot_tables', ISNULL(MAX([batch]), 0) + 1
    FROM [dbo].[migrations]
    HAVING SUM(CASE WHEN [migration] = N'2026_12_23_000001_create_chatbot_tables' THEN 1 ELSE 0 END) = 0
        OR COUNT(*) = 0;

    COMMIT TRANSACTION;
    PRINT 'Done: the chatbot tables and permissions were created.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    PRINT 'FAILED: all changes were undone.';
    THROW;
END CATCH;

/* ---------- Check: expect 6 tables and 2 permissions for Admin ---------- */

SELECT [name] AS [chatbot_table], [create_date]
FROM sys.tables
WHERE [name] LIKE N'chatbot[_]%'
ORDER BY [name];

SELECT r.[name] AS [role], p.[name] AS [permission]
FROM [dbo].[role_has_permissions] x
JOIN [dbo].[roles] r       ON r.[id] = x.[role_id]
JOIN [dbo].[permissions] p ON p.[id] = x.[permission_id]
WHERE p.[name] LIKE N'chatbot-%'
ORDER BY p.[name];
GO
