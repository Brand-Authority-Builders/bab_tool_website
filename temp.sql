ALTER TABLE saved_lists
DROP INDEX unique_workspace_list_name;

ALTER TABLE saved_lists
ADD UNIQUE KEY unique_user_workspace_list_name
(workspace_id, user_id, name);