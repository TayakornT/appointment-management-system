# How to put the app online

You use three free websites:

| Website | Job |
|---|---|
| GitHub | Keeps your code |
| Neon | Keeps your data |
| Render | Runs the app and gives you the address |

## Part 1: Make the database (Neon)

1. Go to https://neon.com and sign up.
2. Create a project. Name it `salon` and choose the region **Singapore**.
3. Click **Connect** and copy the long text that starts with `postgresql://`

This text contains a password. Do not show it to anybody. You paste it in Part 3.

## Part 2: Upload the code (GitHub)

1. Go to https://github.com and sign up.
2. In the project folder, double-click **prepare_github.command**.
3. If a window asks you to install developer tools, click **Install**, wait, and do step 2 again.
4. Visual Studio Code opens. Click **Source Control** (the branch symbol on the left).
5. Click **Publish Branch**, log in to GitHub, and choose the **private** repository.

## Part 3: Start the app (Render)

1. Go to https://render.com and sign up with your GitHub account.
2. Click **New**, then **Blueprint**.
3. Choose your repository. If you cannot see it, let Render use it on GitHub.
4. Fill in three boxes:

| Box | What to type |
|---|---|
| DATABASE_URL | Paste the text from Neon |
| ADMIN_EMAIL | Your email |
| ADMIN_PASSWORD | A new password with 10 or more characters |

5. Click **Deploy Blueprint**.
6. Wait a few minutes, until it says **Live**.
7. Copy the address at the top. **This is your application URL.** It is https://salon-chaba.onrender.com

## Part 4: Check that it works

1. Open the address on your phone.
2. Log in with your ADMIN_EMAIL and ADMIN_PASSWORD.
3. On your Mac, double-click **test_deployment.command**. Type the address, email and password.
4. The results are in **deployment_results.txt**.

## If something goes wrong

| Problem | Do this |
|---|---|
| The page needs about a minute to open | Normal. The free app sleeps when nobody uses it |
| Render says "DATABASE_URL is not a valid address" | Copy the whole text from Neon again |
| Render says "ADMIN_PASSWORD cannot be used" | Choose a longer password, without your name or email |
| prepare_github says STOP | A password is in your code. Remove it from the file that is shown |

The names of buttons can change a little. More details are in `docs/PHASE_6_DEPLOYMENT.pdf`.
