# How to run the app

## Start

1. Open **Docker Desktop**. Wait until it says it is running.
2. Open the folder `appointment-management-system`.
3. Double-click **start_app.command**.
4. Wait. Your browser opens the app at http://127.0.0.1:4002

Keep the black or white Terminal window open while you use the app.

## Log in

1. Open the file **demo_accounts.txt** in the same folder.
2. Copy an email and its password.
3. In the app, click **Log in** and paste them.

| Account | What you can do |
|---|---|
| Customer | Book, move and cancel appointments |
| Staff | See the schedule and confirm bookings |
| Administrator | Manage everything and see the reports |

## Stop

Click the Terminal window and press **Control + C**. Your data is saved.

## Test

1. Stop the app first.
2. Double-click **run_all_tests.command**.
3. Chrome opens and clicks by itself. Do not touch it.
4. Open **all_results.txt** to see the results.

## If something goes wrong

| Problem | Do this |
|---|---|
| "Docker did not start" | Open Docker Desktop, wait one minute, and try again |
| The page does not open | Type http://127.0.0.1:4002 in your browser |
| "The application is still running" | Press Control + C in the app window, then try again |
| "Too many wrong passwords" | Wait 15 minutes, or stop and start the app |
| The login is refused | Copy the password again from demo_accounts.txt, without spaces |

## Remember

Do not share **demo_accounts.txt** or **backend/.env**. They contain passwords.

To put the app on the internet, follow `docs/PHASE_6_DEPLOYMENT.pdf`.
