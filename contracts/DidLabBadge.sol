// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title DidLabBadge
 * @dev Minimal ERC-721 badge with admin-only minting and IPFS metadata.
 */
contract DidLabBadge is ERC721URIStorage, AccessControl {
    uint256 public nextId;

    constructor() ERC721("DidLabBadge", "DLB") {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function mint(address to, string calldata uri)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
        returns (uint256)
    {
        uint256 tokenId = ++nextId;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        return tokenId;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721URIStorage, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
