const anchor = require("@coral-xyz/anchor");
const { PublicKey, Connection, clusterApiUrl } = require("@solana/web3.js");

// Program ID from your smart contract
const PROGRAM_ID = new PublicKey("3Fg8pMJTqHaqVs9zQBaMqjbYtzv4xNuvy9Wusv71kcis");

// Connection to Solana devnet
const connection = new Connection(clusterApiUrl("devnet"), "confirmed");

// Your program IDL - generated from clip_token.json
const IDL = {
  "address": "3Fg8pMJTqHaqVs9zQBaMqjbYtzv4xNuvy9Wusv71kcis",
  "metadata": {
    "name": "clip_token",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "initialize_user",
      "discriminator": [111, 17, 185, 250, 60, 122, 38, 254],
      "accounts": [
        {
          "name": "user_account",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [117, 115, 101, 114]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authority",
          "writable": true,
          "signer": true
        },
        {
          "name": "system_program",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "watch_video_reward",
      "discriminator": [1, 5, 110, 235, 15, 187, 159, 2],
      "accounts": [
        {
          "name": "user_account",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [117, 115, 101, 114]
              },
              {
                "kind": "account",
                "path": "authority"
              }
            ]
          }
        },
        {
          "name": "authority",
          "signer": true
        }
      ],
      "args": [
        {
          "name": "video_id",
          "type": "string"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "UserAccount",
      "discriminator": [211, 33, 136, 16, 186, 110, 242, 127]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "VideoAlreadyWatched",
      "msg": "User has already watched this video"
    }
  ],
  "types": [
    {
      "name": "UserAccount",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "watched_videos",
            "type": {
              "vec": "string"
            }
          },
          {
            "name": "clip_tokens",
            "type": "u64"
          }
        ]
      }
    }
  ]
};

/**
 * Initialize a new user account
 * Call this once per user when they first use the app
 */
async function initializeUser(userWallet) {
  try {
    const provider = new anchor.AnchorProvider(connection, userWallet, {});
    const program = new anchor.Program(IDL, PROGRAM_ID, provider);

    // Derive the user account PDA
    const [userAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("user"), userWallet.publicKey.toBuffer()],
      PROGRAM_ID
    );

    const tx = await program.methods
      .initializeUser()
      .accounts({
        userAccount: userAccountPDA,
        authority: userWallet.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    console.log("User initialized:", tx);
    return { success: true, tx };
  } catch (error) {
    console.error("Error initializing user:", error);
    return { success: false, error };
  }
}

/**
 * Reward user for watching a video
 * Call this when user finishes watching a video
 */
async function watchVideoReward(videoId, userWallet) {
  try {
    const provider = new anchor.AnchorProvider(connection, userWallet, {});
    const program = new anchor.Program(IDL, PROGRAM_ID, provider);

    // Derive the user account PDA
    const [userAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("user"), userWallet.publicKey.toBuffer()],
      PROGRAM_ID
    );

    const tx = await program.methods
      .watchVideoReward(videoId)
      .accounts({
        userAccount: userAccountPDA,
        authority: userWallet.publicKey,
      })
      .rpc();

    console.log("Video reward given:", tx);
    return { success: true, tx, tokensEarned: 1 };
  } catch (error) {
    console.error("Error giving reward:", error);
    // Check if it's because video was already watched
    if (error.message.includes("VideoAlreadyWatched")) {
      return { success: false, alreadyWatched: true };
    }
    return { success: false, error };
  }
}

/**
 * Get user's total clip tokens
 * Call this for the profile screen
 */
async function getUserTokens(userWallet) {
  try {
    const provider = new anchor.AnchorProvider(connection, userWallet, {});
    const program = new anchor.Program(IDL, PROGRAM_ID, provider);

    // Derive the user account PDA
    const [userAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("user"), userWallet.publicKey.toBuffer()],
      PROGRAM_ID
    );

    const userAccount = await program.account.userAccount.fetch(userAccountPDA);
    return userAccount.clipTokens.toNumber();
  } catch (error) {
    console.error("Error getting tokens:", error);
    return 0; // Return 0 if user account doesn't exist yet
  }
}

/**
 * Check if user account exists
 * Helper function to see if user needs initialization
 */
async function userAccountExists(userWallet) {
  try {
    const [userAccountPDA] = PublicKey.findProgramAddressSync(
      [Buffer.from("user"), userWallet.publicKey.toBuffer()],
      PROGRAM_ID
    );

    const accountInfo = await connection.getAccountInfo(userAccountPDA);
    return accountInfo !== null;
  } catch (error) {
    return false;
  }
}

module.exports = {
  initializeUser,
  watchVideoReward,
  getUserTokens,
  userAccountExists
};